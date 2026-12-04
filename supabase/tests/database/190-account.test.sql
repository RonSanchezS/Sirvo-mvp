begin;
select plan(14);

insert into auth.users (id, aud, role, email, is_anonymous) values
  ('90000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-90@example.invalid', true),
  ('90000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'u3-90@example.invalid', true);
insert into public.organizations(id, name) values ('90000000-0000-0000-0000-000000000a01', 'Org 90');
insert into public.locals(id, org_id, name, slug, staff_code, qr_payment_image_path) values
  ('90000000-0000-0000-0000-000000000b01', '90000000-0000-0000-0000-000000000a01', 'Local 90', 'local-90', 'AB9090',
   '90000000-0000-0000-0000-000000000b01/qr.png');
insert into public.staff(id, local_id, name, phone, login_kind) values
  ('90000000-0000-0000-0000-000000000c01', '90000000-0000-0000-0000-000000000b01', 'Cajero 90', '90000001', 'pin');
insert into public.tables(id, local_id, number) values ('90000000-0000-0000-0000-000000000e01', '90000000-0000-0000-0000-000000000b01', 3);
insert into public.table_sessions(id, local_id, table_id, status, opened_via) values
  ('90000000-0000-0000-0000-000000000f01', '90000000-0000-0000-0000-000000000b01', '90000000-0000-0000-0000-000000000e01', 'open', 'qr');
insert into public.session_devices(local_id, session_id, device_uid) values
  ('90000000-0000-0000-0000-000000000b01', '90000000-0000-0000-0000-000000000f01', '90000000-0000-0000-0000-000000000001');
insert into public.categories (id, local_id, name, position, active)
values ('90000000-0000-0000-0000-000000000d01', '90000000-0000-0000-0000-000000000b01', 'Platos', 1, true);
insert into public.dishes (id, local_id, category_id, name, position)
values ('90000000-0000-0000-0000-000000000d02', '90000000-0000-0000-0000-000000000b01', '90000000-0000-0000-0000-000000000d01', 'Plato', 1);
insert into public.orders (id, local_id, session_id, source, status, idempotency_key)
values ('90000000-0000-0000-0000-000000000a02', '90000000-0000-0000-0000-000000000b01', '90000000-0000-0000-0000-000000000f01', 'qr', 'sent', gen_random_uuid());
insert into public.order_items (id, local_id, session_id, order_id, dish_id, dish_name, portion_name,
  removed_ingredients, extras, unit_price_cents, allergens, state)
select ids.id::uuid, o.local_id, o.session_id, o.id, '90000000-0000-0000-0000-000000000d02'::uuid, ids.name, 'Única', '{}', '[]', ids.price, '{}', ids.state
from public.orders o
cross join (values
  ('90000000-0000-0000-0000-0000000000a1', 'Silpancho', 3000, 'entregado'),
  ('90000000-0000-0000-0000-0000000000a2', 'Anulado', 2000, 'anulado'),
  ('90000000-0000-0000-0000-0000000000a3', 'Rechazado', 1000, 'rechazado'),
  ('90000000-0000-0000-0000-0000000000a4', 'Sopa', 2000, 'nuevo')
) ids(id, name, price, state)
where o.id = '90000000-0000-0000-0000-000000000a02';
insert into public.payments (local_id, session_id, kind, method, amount_cents, staff_id, idempotency_key)
values ('90000000-0000-0000-0000-000000000b01', '90000000-0000-0000-0000-000000000f01', 'payment', 'efectivo', 1500,
  '90000000-0000-0000-0000-000000000c01', gen_random_uuid());

set local role authenticated;
set local request.jwt.claims = '{"sub":"90000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":true}';
create temp table acc as select public.get_account('90000000-0000-0000-0000-000000000f01') as j;
select is((select jsonb_array_length(j -> 'items') from acc), 2, 'CA-01 / RN-01: voided and rejected items are excluded');
select is((select j ->> 'total_cents' from acc), '5000', 'QA-01: total counts only valid items');
select is((select j ->> 'paid_cents' from acc), '1500', 'QA-01: paid reflects the partial payment');
select is((select j ->> 'balance_cents' from acc), '3500', 'QA-01: balance = total - paid');
select is((select j ->> 'qr_path' from acc), '90000000-0000-0000-0000-000000000b01/qr.png', 'CA-01: the payment QR path is exposed');

select lives_ok($$select public.save_fiscal_data('90000000-0000-0000-0000-000000000f01', ' 123 ', 'Perez', '70012345', true)$$, 'consent on saves');
reset role;
select is((select phone from public.fiscal_data), '70012345', 'CA-02: phone stored with consent');
select ok((select consent_at is not null from public.fiscal_data), 'CA-02: consent_at set with consent');
select is((select nit_ci from public.fiscal_data), '123', 'NIT is trimmed');

set local role authenticated;
set local request.jwt.claims = '{"sub":"90000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":true}';
select lives_ok($$select public.save_fiscal_data('90000000-0000-0000-0000-000000000f01', '123', 'Perez', '70012345', false)$$, 'QA-02: consent off does not error');
reset role;
select ok((select phone is null and consent_at is null and not phone_consent from public.fiscal_data), 'QA-02: phone discarded and consent_at cleared');

set local role authenticated;
set local request.jwt.claims = '{"sub":"90000000-0000-0000-0000-000000000003","role":"authenticated","is_anonymous":true}';
select throws_ok($$select public.save_fiscal_data('90000000-0000-0000-0000-000000000f01', '1', 'X', null, false)$$, 'P0001', 'forbidden', 'RN-03: a foreign device cannot save');
set local request.jwt.claims = '{}';
select throws_ok($$select public.get_account('90000000-0000-0000-0000-000000000f01')$$, 'P0001', 'not_authenticated', 'no identity is rejected');
set local role anon;
select throws_ok($$select public.get_account('90000000-0000-0000-0000-000000000f01')$$, '42501', null, 'the anon role cannot execute get_account');
select * from finish();
rollback;
