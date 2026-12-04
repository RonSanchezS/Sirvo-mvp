-- SCRUM-17: alta masiva de mesas y rotación de credenciales QR/NFC. El CRUD simple de zonas y mesas ya queda
-- cubierto por las políticas de escritura de managers; los tokens no tienen grant de UPDATE, así que rotan aquí.

-- Idempotente: los números que ya existen se omiten (se devuelven en "skipped") y nunca se duplican filas.
create function public.tables_bulk_create(p_local uuid, p_zone uuid, p_from integer, p_to integer)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_created integer[];
begin
  if not private.can_manage_writable_local(p_local) then perform private.fail('forbidden'); end if;
  if p_from is null or p_to is null or p_from < 1 or p_to < p_from or p_to - p_from >= 500 then
    perform private.fail('invalid_state');
  end if;
  if p_zone is not null and not exists (select 1 from public.zones where id = p_zone and local_id = p_local) then
    perform private.fail('not_found');
  end if;

  with ins as (
    insert into public.tables (local_id, number, zone_id)
    select p_local, n, p_zone from generate_series(p_from, p_to) n
    on conflict do nothing
    returning number
  )
  select coalesce(array_agg(number order by number), '{}') into v_created from ins;

  if cardinality(v_created) > 0 then
    perform private.audit(p_local, 'create_tables', 'table', null, null,
      jsonb_build_object('created', to_jsonb(v_created), 'zone_id', p_zone), null);
  end if;
  return jsonb_build_object(
    'created', to_jsonb(v_created),
    'skipped', coalesce((select to_jsonb(array_agg(n order by n)) from generate_series(p_from, p_to) n
                         where n <> all (v_created)), '[]'::jsonb));
end;
$$;

-- Cambia solo el token pedido. Con sesión abierta no cambia nada. La auditoría no guarda los tokens.
create function public.table_rotate_token(p_table uuid, p_kind text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_table public.tables;
  v_token text := translate(encode(extensions.gen_random_bytes(16), 'base64'), '+/=', '-_');
begin
  select * into v_table from public.tables where id = p_table for update;
  if not found then perform private.fail('not_found'); end if;
  if not private.can_manage_writable_local(v_table.local_id) then perform private.fail('forbidden'); end if;
  if p_kind not in ('qr', 'nfc') then perform private.fail('invalid_state'); end if;
  if exists (select 1 from public.table_sessions where table_id = p_table and status = 'open') then
    perform private.fail('invalid_state');
  end if;

  if p_kind = 'qr' then
    update public.tables set qr_token = v_token where id = p_table;
  else
    update public.tables set nfc_token = v_token where id = p_table;
  end if;
  perform private.audit(v_table.local_id, 'rotate_table_token', 'table', p_table, null,
    jsonb_build_object('kind', p_kind, 'number', v_table.number), null);
end;
$$;

revoke all on function public.tables_bulk_create(uuid, uuid, integer, integer), public.table_rotate_token(uuid, text)
  from public, anon;
grant execute on function public.tables_bulk_create(uuid, uuid, integer, integer), public.table_rotate_token(uuid, text)
  to authenticated;
