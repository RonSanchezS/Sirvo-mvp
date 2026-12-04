-- SCRUM-15: administración del catálogo. Tablas, RLS de lectura/escritura de managers y auditoría de precios
-- ya existen; aquí se cierran RN-01 (al menos una porción), RN-05 (bucket dish-images) y el alta atómica.

-- Placeholder (pregunta abierta para Producto/Seguridad): 2 MiB y PNG/JPEG/WebP, igual que local-assets.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dish-images', 'dish-images', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Los objetos viven en <local_id>/<archivo>; reutiliza la validación de carpeta de local-assets.
create policy dish_images_public_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'dish-images');
create policy dish_images_manager_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'dish-images' and private.can_manage_asset(name));
create policy dish_images_manager_update on storage.objects for update to authenticated
  using (bucket_id = 'dish-images' and private.can_manage_asset(name))
  with check (bucket_id = 'dish-images' and private.can_manage_asset(name));
create policy dish_images_manager_delete on storage.objects for delete to authenticated
  using (bucket_id = 'dish-images' and private.can_manage_asset(name));

-- La imagen del plato solo puede apuntar a la carpeta de su propio local.
create function private.check_dish_image() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.image_path is not null and left(new.image_path, 37) <> new.local_id::text || '/' then
    perform private.fail('invalid_state');
  end if;
  return new;
end;
$$;

-- RN-01: tras borrar una porción el plato debe conservar al menos una. dish_delete avisa con una variable local.
create function private.keep_one_portion() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if current_setting('sirvo.deleting_dish', true) is distinct from old.dish_id::text
    and exists (select 1 from public.dishes where id = old.dish_id)
    and not exists (select 1 from public.dish_portions where dish_id = old.dish_id) then
    perform private.fail('invalid_state');
  end if;
  return null;
end;
$$;
revoke all on function private.check_dish_image(), private.keep_one_portion() from public, anon, authenticated;

create trigger dishes_check_image before insert or update of image_path on public.dishes
  for each row execute function private.check_dish_image();
create trigger dish_portions_keep_one after delete on public.dish_portions
  for each row execute function private.keep_one_portion();

-- Los platos nacen solo por RPC, para que siempre tengan porción. El resto del CRUD sigue por tabla (RLS).
revoke insert on public.dishes from authenticated;

-- p_portions: [{"name": "...", "price_cents": 1200}, ...] con al menos una; precios enteros >= 0.
create function public.dish_create(
  p_local uuid, p_category uuid, p_name text, p_description text, p_daily_quota integer, p_portions jsonb
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_dish uuid;
  v_item jsonb;
  v_pos integer := 0;
begin
  if not private.can_manage_writable_local(p_local) then perform private.fail('forbidden'); end if;
  if not exists (select 1 from public.categories where id = p_category and local_id = p_local) then
    perform private.fail('not_found');
  end if;
  if p_name is null or btrim(p_name) = '' or p_portions is null or jsonb_typeof(p_portions) <> 'array'
    or jsonb_array_length(p_portions) < 1 or (p_daily_quota is not null and p_daily_quota <= 0) then
    perform private.fail('invalid_state');
  end if;
  for v_item in select * from jsonb_array_elements(p_portions) loop
    if jsonb_typeof(v_item -> 'price_cents') <> 'number' or (v_item ->> 'price_cents') !~ '^[0-9]{1,12}$'
      or btrim(coalesce(v_item ->> 'name', '')) = '' then
      perform private.fail('invalid_state');
    end if;
  end loop;

  insert into public.dishes (local_id, category_id, name, description, daily_quota, position)
  values (p_local, p_category, btrim(p_name), nullif(btrim(coalesce(p_description, '')), ''), p_daily_quota,
    coalesce((select max(position) + 1 from public.dishes where local_id = p_local and category_id = p_category), 0))
  returning id into v_dish;

  for v_item in select * from jsonb_array_elements(p_portions) loop
    insert into public.dish_portions (local_id, dish_id, name, price_cents, position)
    values (p_local, v_dish, btrim(v_item ->> 'name'), (v_item ->> 'price_cents')::bigint, v_pos);
    v_pos := v_pos + 1;
  end loop;

  perform private.audit(p_local, 'create_dish', 'dish', v_dish, null,
    jsonb_build_object('name', btrim(p_name), 'portions', p_portions), null);
  return v_dish;
end;
$$;

-- Reemplaza los alérgenos del plato de forma atómica; los códigos deben existir en la lista seed.
create function public.dish_set_allergens(p_dish uuid, p_codes text[]) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_local uuid;
begin
  select local_id into v_local from public.dishes where id = p_dish for update;
  if not found then perform private.fail('not_found'); end if;
  if not private.can_manage_writable_local(v_local) then perform private.fail('forbidden'); end if;
  if exists (select 1 from unnest(coalesce(p_codes, '{}')) c where c not in (select code from public.allergens)) then
    perform private.fail('invalid_state');
  end if;
  delete from public.dish_allergens where dish_id = p_dish;
  insert into public.dish_allergens (local_id, dish_id, allergen_code)
  select v_local, p_dish, c from (select distinct unnest(coalesce(p_codes, '{}')) c) x;
end;
$$;

-- Borra el plato con todo lo que cuelga de él. Falla (23503) si tiene pedidos o carritos: desactívalo.
create function public.dish_delete(p_dish uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_dish public.dishes;
begin
  select * into v_dish from public.dishes where id = p_dish for update;
  if not found then perform private.fail('not_found'); end if;
  if not private.can_manage_writable_local(v_dish.local_id) then perform private.fail('forbidden'); end if;
  perform set_config('sirvo.deleting_dish', p_dish::text, true);
  delete from public.dish_allergens where dish_id = p_dish;
  delete from public.dish_ingredients where dish_id = p_dish;
  delete from public.dish_extras where dish_id = p_dish;
  delete from public.dish_portions where dish_id = p_dish;
  delete from public.dishes where id = p_dish;
  perform set_config('sirvo.deleting_dish', '', true);
  perform private.audit(v_dish.local_id, 'delete_dish', 'dish', p_dish,
    jsonb_build_object('name', v_dish.name), null, null);
end;
$$;

revoke all on function public.dish_create(uuid, uuid, text, text, integer, jsonb), public.dish_set_allergens(uuid, text[]),
  public.dish_delete(uuid) from public, anon;
grant execute on function public.dish_create(uuid, uuid, text, text, integer, jsonb), public.dish_set_allergens(uuid, text[]),
  public.dish_delete(uuid) to authenticated;
