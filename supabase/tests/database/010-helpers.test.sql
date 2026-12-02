begin;
select plan(6);

insert into public.organizations (id, name)
values ('11000000-0000-0000-0000-000000000001', 'Pruebas auxiliares');
insert into public.locals (id, org_id, name, slug, staff_code)
values ('12000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000001', 'Local', 'pruebas-helpers', 'TH0001');
insert into public.staff (id, local_id, name, phone, login_kind)
values ('13000000-0000-0000-0000-000000000001', '12000000-0000-0000-0000-000000000001', 'Cajero', '70000001', 'pin');
insert into public.tables (id, local_id, number)
values
  ('14000000-0000-0000-0000-000000000001', '12000000-0000-0000-0000-000000000001', 1),
  ('14000000-0000-0000-0000-000000000002', '12000000-0000-0000-0000-000000000001', 2);
insert into public.table_sessions (id, local_id, table_id, status, opened_via)
values
  ('15000000-0000-0000-0000-000000000001', '12000000-0000-0000-0000-000000000001', '14000000-0000-0000-0000-000000000001', 'open', 'qr'),
  ('15000000-0000-0000-0000-000000000002', '12000000-0000-0000-0000-000000000001', '14000000-0000-0000-0000-000000000002', 'open', 'qr');

insert into public.categories (id, local_id, name, position, active)
values ('16000000-0000-0000-0000-000000000001', '12000000-0000-0000-0000-000000000001', 'Platos', 1, true);
insert into public.dishes (id, local_id, category_id, name, position)
values ('17000000-0000-0000-0000-000000000001', '12000000-0000-0000-0000-000000000001', '16000000-0000-0000-0000-000000000001', 'Plato', 1);
insert into public.orders (id, local_id, session_id, source, status, idempotency_key)
values ('18000000-0000-0000-0000-000000000001', '12000000-0000-0000-0000-000000000001', '15000000-0000-0000-0000-000000000001', 'qr', 'sent', gen_random_uuid());
insert into public.order_items (
  id, local_id, session_id, order_id, dish_id, dish_name, portion_name,
  removed_ingredients, extras, unit_price_cents, allergens, state
)
select ids.id::uuid, o.local_id, o.session_id, o.id, '17000000-0000-0000-0000-000000000001',
  'Plato', 'Única', '{}', '[]', ids.price, '{}', ids.state
from public.orders o
cross join (values
  ('19000000-0000-0000-0000-000000000001', 1000, 'entregado'),
  ('19000000-0000-0000-0000-000000000002', 2000, 'anulado'),
  ('19000000-0000-0000-0000-000000000003', 3000, 'rechazado')
) ids(id, price, state)
where o.id = '18000000-0000-0000-0000-000000000001';
insert into public.payments (
  local_id, session_id, kind, method, amount_cents, order_item_id, reason, staff_id, idempotency_key
)
values
  ('12000000-0000-0000-0000-000000000001', '15000000-0000-0000-0000-000000000001', 'payment', 'efectivo',
    800, null, null, '13000000-0000-0000-0000-000000000001', gen_random_uuid()),
  ('12000000-0000-0000-0000-000000000001', '15000000-0000-0000-0000-000000000001', 'refund', 'efectivo',
    200, '19000000-0000-0000-0000-000000000002', 'Anulación', '13000000-0000-0000-0000-000000000001', gen_random_uuid());

select is(private.business_day_start('12000000-0000-0000-0000-000000000001', '2026-12-02 03:59:00-04'),
  '2026-12-01 04:00:00-04'::timestamptz, '03:59 belongs to the previous business day');
select is(private.business_day_start('12000000-0000-0000-0000-000000000001', '2026-12-02 04:01:00-04'),
  '2026-12-02 04:00:00-04'::timestamptz, '04:01 belongs to the new business day');
select is(private.session_balance('15000000-0000-0000-0000-000000000001'),
  400::bigint, 'balance excludes voided and rejected items and includes refunds');
select is(private.session_balance('15000000-0000-0000-0000-000000000002'),
  0::bigint, 'an empty session starts with zero balance');
select ok((select bool_and(qr_token ~ '^[A-Za-z0-9_-]{22}$' and nfc_token ~ '^[A-Za-z0-9_-]{22}$')
  from public.tables where local_id = '12000000-0000-0000-0000-000000000001'),
  'table insert creates two base64url tokens without padding');
select is((select count(distinct token)
  from public.tables t cross join lateral (values (t.qr_token), (t.nfc_token)) tokens(token)
  where t.local_id = '12000000-0000-0000-0000-000000000001'), 4::bigint, 'two tables have four distinct tokens');

select * from finish();
rollback;
