create function private.is_local_staff(p_local uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.has_role(p_local, array['dueno', 'encargado', 'cajero', 'mesero', 'cocina']);
$$;

create function private.works_in_org(p_org uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.locals l where l.org_id = p_org and private.is_local_staff(l.id)
  );
$$;

create function private.owns_payer(p_type text, p_payer uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.locals l
    where private.has_role(l.id, array['dueno'])
      and (
        (p_type = 'local' and l.id = p_payer)
        or (p_type = 'org' and l.org_id = p_payer and not exists (
          select 1 from public.subscriptions s where s.payer_type = 'local' and s.payer_id = l.id
        ))
      )
  );
$$;

create function private.can_read_payments(p_local uuid, p_session uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.is_session_device(p_session)
    or private.has_role(p_local, array['dueno', 'encargado', 'cajero', 'mesero'])
    or private.is_sirvo_admin();
$$;

revoke all on function private.is_local_staff(uuid), private.works_in_org(uuid),
  private.owns_payer(text, uuid), private.can_read_payments(uuid, uuid) from public, anon, authenticated;
grant execute on function private.is_local_staff(uuid), private.works_in_org(uuid),
  private.owns_payer(text, uuid), private.can_read_payments(uuid, uuid) to authenticated;

-- RLS and column grants together keep local configuration and login metadata private.
revoke all on public.locals, public.staff, public.audit_log from public, anon, authenticated;
revoke all on public.audit_log from service_role;
grant select (id, name, slug) on public.locals to anon, authenticated;
grant select (id, local_id, name, phone, login_kind, pin_must_change, active, created_at)
  on public.staff to authenticated;

create policy locals_public_read on public.locals
  for select to anon, authenticated using (active);
create policy locals_manager_read on public.locals
  for select to authenticated using (private.has_role(id, array['dueno', 'encargado']));
create policy staff_local_read on public.staff
  for select to authenticated using (private.is_local_staff(local_id));

-- The views intentionally run with owner table privileges and enforce their own row predicate.
create view public.local_manager_settings_v with (security_barrier = true) as
select id, staff_code, timezone, order_mode, assignment_mode, day_close_time,
  ready_timeout_min, qr_payment_image_path, active
from public.locals
where private.has_role(id, array['dueno', 'encargado']) or private.is_sirvo_admin();

create view public.staff_manager_status_v with (security_barrier = true) as
select id, local_id, active, failed_pin_attempts, locked
from public.staff
where private.has_role(local_id, array['dueno', 'encargado']) or private.is_sirvo_admin();

revoke all on public.local_manager_settings_v, public.staff_manager_status_v
  from public, anon, authenticated;
grant select on public.local_manager_settings_v, public.staff_manager_status_v to authenticated;

-- Require the same access as payments to avoid showing a partial balance to kitchen staff.
create view public.session_balance_v with (security_invoker = true) as
select
  s.id as session_id,
  coalesce(i.total_cents, 0)::bigint as total_cents,
  coalesce(p.paid_cents, 0)::bigint as paid_cents,
  coalesce(p.refunded_cents, 0)::bigint as refunded_cents,
  (coalesce(i.total_cents, 0) - coalesce(p.paid_cents, 0) + coalesce(p.refunded_cents, 0))::bigint as balance_cents
from public.table_sessions s
left join lateral (
  select sum(item.unit_price_cents * item.qty) as total_cents
  from public.order_items item
  where item.local_id = s.local_id and item.session_id = s.id
    and item.state not in ('anulado', 'rechazado')
) i on true
left join lateral (
  select
    sum(payment.amount_cents) filter (where payment.kind = 'payment') as paid_cents,
    sum(payment.amount_cents) filter (where payment.kind = 'refund') as refunded_cents
  from public.payments payment
  where payment.local_id = s.local_id and payment.session_id = s.id
) p on true
where private.can_read_payments(s.local_id, s.id);

grant select on public.categories, public.dishes, public.dish_portions, public.dish_ingredients,
  public.dish_extras, public.dish_allergens, public.allergens to anon, authenticated;
grant select on public.organizations, public.plans, public.features, public.plan_features,
  public.modules, public.subscriptions, public.subscription_payments, public.nfc_tag_orders,
  public.terms_acceptances, public.sirvo_admins, public.staff_roles, public.shifts, public.zones,
  public.zone_assignments, public.tables, public.table_sessions, public.session_devices,
  public.waiter_calls, public.cart_items, public.orders, public.order_items, public.payments,
  public.fiscal_data, public.push_subscriptions, public.notifications, public.session_balance_v
  to authenticated;

create policy categories_public_read on public.categories for select to anon, authenticated
  using (active and exists (select 1 from public.locals l where l.id = local_id));
create policy dishes_public_read on public.dishes for select to anon, authenticated
  using (active and exists (select 1 from public.categories c where c.id = category_id and c.active));
create policy dish_portions_public_read on public.dish_portions for select to anon, authenticated
  using (exists (select 1 from public.dishes d where d.id = dish_id and d.active));
create policy dish_ingredients_public_read on public.dish_ingredients for select to anon, authenticated
  using (exists (select 1 from public.dishes d where d.id = dish_id and d.active));
create policy dish_extras_public_read on public.dish_extras for select to anon, authenticated
  using (exists (select 1 from public.dishes d where d.id = dish_id and d.active));
create policy dish_allergens_public_read on public.dish_allergens for select to anon, authenticated
  using (exists (select 1 from public.dishes d where d.id = dish_id and d.active));
create policy allergens_public_read on public.allergens for select to anon, authenticated using (true);

create policy organizations_staff_read on public.organizations
  for select to authenticated using (private.works_in_org(id));
create policy subscription_owners_read on public.subscriptions
  for select to authenticated using (private.owns_payer(payer_type, payer_id));
create policy subscription_payments_owners_read on public.subscription_payments
  for select to authenticated using (exists (
    select 1 from public.subscriptions s where s.id = subscription_id
  ));
create policy terms_self_read on public.terms_acceptances
  for select to authenticated using (user_id = (select auth.uid()));

create policy table_sessions_actor_read on public.table_sessions
  for select to authenticated using (private.is_local_staff(local_id) or private.is_session_device(id));
create policy order_actor_read on public.orders
  for select to authenticated using (private.is_local_staff(local_id) or private.is_session_device(session_id));
create policy order_items_actor_read on public.order_items
  for select to authenticated using (private.is_local_staff(local_id) or private.is_session_device(session_id));
create policy waiter_calls_actor_read on public.waiter_calls
  for select to authenticated using (private.is_local_staff(local_id) or private.is_session_device(session_id));
create policy cart_actor_read on public.cart_items
  for select to authenticated using (device_uid = (select auth.uid()) or private.is_local_staff(local_id));
create policy payments_actor_read on public.payments
  for select to authenticated using (private.can_read_payments(local_id, session_id));
create policy fiscal_actor_read on public.fiscal_data
  for select to authenticated using (
    private.is_session_device(session_id)
    or private.has_role(local_id, array['dueno', 'encargado', 'cajero'])
  );
create policy notifications_recipient_read on public.notifications
  for select to authenticated using (staff_id = private.current_staff_id(local_id));
create policy push_subscriptions_owner_read on public.push_subscriptions
  for select to authenticated using (staff_id = private.current_staff_id(local_id));

do $$
declare
  tbl text;
begin
  foreach tbl in array array['staff_roles', 'shifts', 'zones', 'zone_assignments', 'tables'] loop
    execute format(
      'create policy staff_local_read on public.%I for select to authenticated using (private.is_local_staff(local_id))',
      tbl
    );
  end loop;

  foreach tbl in array array['categories', 'dishes', 'dish_portions', 'dish_ingredients', 'dish_extras', 'dish_allergens'] loop
    execute format(
      'create policy catalog_manager_read on public.%I for select to authenticated using (private.has_role(local_id, array[''dueno'', ''encargado'']))',
      tbl
    );
  end loop;

  -- audit_log deliberately has no API grant or policy, including for Sirvo admins.
  foreach tbl in array array[
    'organizations', 'locals', 'plans', 'features', 'plan_features', 'modules',
    'subscriptions', 'subscription_payments', 'nfc_tag_orders', 'terms_acceptances', 'sirvo_admins',
    'staff', 'staff_roles', 'shifts', 'zones', 'zone_assignments', 'tables', 'table_sessions',
    'session_devices', 'waiter_calls', 'categories', 'dishes', 'dish_portions', 'dish_ingredients',
    'dish_extras', 'dish_allergens', 'allergens', 'cart_items', 'orders', 'order_items', 'payments',
    'fiscal_data', 'push_subscriptions', 'notifications'
  ] loop
    execute format(
      'create policy sirvo_admin_read on public.%I for select to authenticated using ((select private.is_sirvo_admin()))',
      tbl
    );
  end loop;
end;
$$;
