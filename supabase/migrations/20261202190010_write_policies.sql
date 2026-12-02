create function private.can_manage_writable_local(p_local uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select case
    when private.has_role(p_local, array['dueno', 'encargado'])
      then private.local_writable(p_local)
    else false
  end;
$$;

revoke all on function private.can_manage_writable_local(uuid) from public, anon, authenticated;
grant execute on function private.can_manage_writable_local(uuid) to authenticated;

-- Local creation is a Sirvo admin RPC. Managers can change only the settings described in D1.
grant update (order_mode, assignment_mode, day_close_time, ready_timeout_min, qr_payment_image_path)
  on public.locals to authenticated;
create policy local_manager_settings_update on public.locals for update to authenticated
  using (private.can_manage_writable_local(id))
  with check (private.can_manage_writable_local(id));

grant insert (local_id, name), update (name) on public.zones to authenticated;
grant insert (local_id, number, zone_id, active), update (number, zone_id, active)
  on public.tables to authenticated;
grant insert (local_id, name, position, active), update (name, position, active)
  on public.categories to authenticated;
grant insert (local_id, category_id, name, description, image_path, available, daily_quota, position, active),
  update (category_id, name, description, image_path, available, daily_quota, position, active)
  on public.dishes to authenticated;
grant insert (local_id, dish_id, name, price_cents, position), update (name, price_cents, position)
  on public.dish_portions to authenticated;
grant insert (local_id, dish_id, name), update (name)
  on public.dish_ingredients to authenticated;
grant insert (local_id, dish_id, name, price_cents), update (name, price_cents)
  on public.dish_extras to authenticated;
grant insert (local_id, dish_id, allergen_code) on public.dish_allergens to authenticated;
grant delete on public.zones, public.tables, public.categories, public.dishes, public.dish_portions,
  public.dish_ingredients, public.dish_extras, public.dish_allergens to authenticated;

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'zones', 'tables', 'categories', 'dishes', 'dish_portions',
    'dish_ingredients', 'dish_extras', 'dish_allergens'
  ] loop
    execute format(
      'create policy manager_insert on public.%I for insert to authenticated with check (private.can_manage_writable_local(local_id))',
      tbl
    );
    execute format(
      'create policy manager_update on public.%I for update to authenticated using (private.can_manage_writable_local(local_id)) with check (private.can_manage_writable_local(local_id))',
      tbl
    );
    execute format(
      'create policy manager_delete on public.%I for delete to authenticated using (private.can_manage_writable_local(local_id))',
      tbl
    );
  end loop;
end;
$$;
