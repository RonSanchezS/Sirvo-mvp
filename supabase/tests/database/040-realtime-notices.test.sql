begin;
select plan(22);

insert into public.organizations (id, name) values ('42000000-0000-0000-0000-000000000001', 'Org Avisos');
insert into public.locals (id, org_id, name, slug, staff_code, active) values
  ('43000000-0000-0000-0000-000000000001', '42000000-0000-0000-0000-000000000001', 'Local Avisos A', 'avisos-a', 'AA0001', true),
  ('43000000-0000-0000-0000-000000000002', '42000000-0000-0000-0000-000000000001', 'Local Avisos B', 'avisos-b', 'AB0002', true);
insert into public.staff (id, local_id, name, phone, login_kind) values
  ('44000000-0000-0000-0000-000000000001', '43000000-0000-0000-0000-000000000001', 'Staff A', '73000001', 'email'),
  ('44000000-0000-0000-0000-000000000002', '43000000-0000-0000-0000-000000000002', 'Staff B', '73000002', 'email');
insert into public.tables (id, local_id, number) values
  ('45000000-0000-0000-0000-000000000001', '43000000-0000-0000-0000-000000000001', 1);

select is(
  (select count(*) from pg_trigger t where not t.tgisinternal and t.tgname in (
    'notify_table_sessions', 'notify_payments', 'notify_waiter_calls',
    'notify_orders', 'notify_order_items', 'notify_notifications')),
  6::bigint, 'notice triggers exist on the six tables');
select ok(not has_function_privilege('authenticated', 'private.notify_orders()', 'EXECUTE')
  and not has_function_privilege('anon', 'private.notify_order_items()', 'EXECUTE'),
  'trigger functions are not executable by API roles');

delete from realtime.messages;

-- table_sessions -> session:<id>
insert into public.table_sessions (id, local_id, table_id, status, opened_via) values
  ('46000000-0000-0000-0000-000000000001', '43000000-0000-0000-0000-000000000001', '45000000-0000-0000-0000-000000000001', 'open', 'qr');
select is(
  (select payload from realtime.messages where topic = 'session:46000000-0000-0000-0000-000000000001'),
  '{"type":"table_sessions","id":"46000000-0000-0000-0000-000000000001"}'::jsonb,
  'session insert sends minimal payload to its session topic');
select ok((select bool_and(private) from realtime.messages), 'broadcasts are private');

-- pending order and its items: session only, no KDS
delete from realtime.messages;
insert into public.categories (id, local_id, name, position, active) values
  ('47000000-0000-0000-0000-000000000001', '43000000-0000-0000-0000-000000000001', 'Cat', 1, true);
insert into public.dishes (id, local_id, category_id, name, position) values
  ('48000000-0000-0000-0000-000000000001', '43000000-0000-0000-0000-000000000001', '47000000-0000-0000-0000-000000000001', 'Plato', 1);
insert into public.orders (id, local_id, session_id, device_uid, source, status, idempotency_key) values
  ('49000000-0000-0000-0000-000000000001', '43000000-0000-0000-0000-000000000001', '46000000-0000-0000-0000-000000000001',
   '4a000000-0000-0000-0000-000000000001', 'qr', 'pending_confirmation', '4b000000-0000-0000-0000-000000000001');
insert into public.order_items (id, local_id, session_id, order_id, dish_id, dish_name, portion_name,
  removed_ingredients, extras, unit_price_cents, allergens, state) values
  ('4c000000-0000-0000-0000-000000000001', '43000000-0000-0000-0000-000000000001', '46000000-0000-0000-0000-000000000001',
   '49000000-0000-0000-0000-000000000001', '48000000-0000-0000-0000-000000000001', 'Plato', 'Normal', '{}', '[]', 1000, '{}', 'nuevo');

select is(
  (select array_agg(payload order by payload ->> 'type') from realtime.messages
    where topic = 'session:46000000-0000-0000-0000-000000000001'),
  array['{"type":"order_items","id":"4c000000-0000-0000-0000-000000000001"}'::jsonb,
        '{"type":"orders","id":"49000000-0000-0000-0000-000000000001"}'::jsonb],
  'pending order and item notify the session with exact payloads');
select is((select count(*) from realtime.messages where topic like 'local:%:kds'), 0::bigint,
  'pending order and its items do not notify KDS');

update public.order_items set state = 'preparando'
  where id = '4c000000-0000-0000-0000-000000000001';
select is((select count(*) from realtime.messages where topic like 'local:%:kds'), 0::bigint,
  'item change of a non-sent order does not notify KDS');

-- pending -> sent: orders notice on KDS
delete from realtime.messages;
update public.orders set status = 'sent', sent_at = now() where id = '49000000-0000-0000-0000-000000000001';
select is(
  (select payload from realtime.messages where topic = 'local:43000000-0000-0000-0000-000000000001:kds'),
  '{"type":"orders","id":"49000000-0000-0000-0000-000000000001"}'::jsonb,
  'order moving to sent notifies KDS with minimal payload');
select is((select count(*) from realtime.messages where topic = 'session:46000000-0000-0000-0000-000000000001'), 1::bigint,
  'order moving to sent also notifies the session');

-- other update of a sent order: no KDS repeat
delete from realtime.messages;
update public.orders set confirmed_by = null where id = '49000000-0000-0000-0000-000000000001';
select is((select count(*) from realtime.messages where topic like 'local:%:kds'), 0::bigint,
  'unrelated update of a sent order does not repeat the KDS notice');

-- item of a sent order: KDS + session
delete from realtime.messages;
update public.order_items set state = 'listo' where id = '4c000000-0000-0000-0000-000000000001';
select is(
  (select payload from realtime.messages where topic = 'local:43000000-0000-0000-0000-000000000001:kds'),
  '{"type":"order_items","id":"4c000000-0000-0000-0000-000000000001"}'::jsonb,
  'item of a sent order notifies KDS');
select is((select count(*) from realtime.messages where topic = 'session:46000000-0000-0000-0000-000000000001'), 1::bigint,
  'item of a sent order notifies the session');

-- payments
delete from realtime.messages;
insert into public.payments (id, local_id, session_id, kind, method, amount_cents, staff_id, idempotency_key) values
  ('4d000000-0000-0000-0000-000000000001', '43000000-0000-0000-0000-000000000001', '46000000-0000-0000-0000-000000000001',
   'payment', 'efectivo', 1000, '44000000-0000-0000-0000-000000000001', '4b000000-0000-0000-0000-000000000002');
select is(
  (select payload from realtime.messages where topic = 'session:46000000-0000-0000-0000-000000000001'),
  '{"type":"payments","id":"4d000000-0000-0000-0000-000000000001"}'::jsonb,
  'payment notifies the session with minimal payload');
select is((select count(*) from realtime.messages where topic not like '%:floor'), 1::bigint, 'payment sends a single notice');

-- waiter_calls
delete from realtime.messages;
insert into public.waiter_calls (id, local_id, session_id, device_uid) values
  ('4e000000-0000-0000-0000-000000000001', '43000000-0000-0000-0000-000000000001', '46000000-0000-0000-0000-000000000001',
   '4a000000-0000-0000-0000-000000000001');
select is(
  (select payload from realtime.messages where topic = 'session:46000000-0000-0000-0000-000000000001'),
  '{"type":"waiter_calls","id":"4e000000-0000-0000-0000-000000000001"}'::jsonb,
  'waiter call notifies the session with minimal payload');
select is((select count(*) from realtime.messages where topic not like '%:floor'), 1::bigint, 'waiter call sends a single notice');

-- table_sessions update
delete from realtime.messages;
update public.table_sessions set first_order_confirmed = true where id = '46000000-0000-0000-0000-000000000001';
select is((select count(*) from realtime.messages where topic = 'session:46000000-0000-0000-0000-000000000001'), 1::bigint,
  'session update notifies the session');

-- notifications -> only staff:<A>
delete from realtime.messages;
insert into public.notifications (id, local_id, staff_id, kind, title, body, url) values
  ('4f000000-0000-0000-0000-000000000001', '43000000-0000-0000-0000-000000000001', '44000000-0000-0000-0000-000000000001',
   'llamado', 'Mesa 1 te llama', 'Llamado de mesa', '/mesero/mesas/1');
select is((select count(*) from realtime.messages), 1::bigint, 'notification sends a single message');
select is((select topic from realtime.messages), 'staff:44000000-0000-0000-0000-000000000001',
  'notification goes only to the target staff topic');
select is(
  (select payload from realtime.messages),
  '{"type":"notification","id":"4f000000-0000-0000-0000-000000000001","kind":"llamado","title":"Mesa 1 te llama","body":"Llamado de mesa","url":"/mesero/mesas/1"}'::jsonb,
  'notification payload has exactly the defined fields');
select is((select count(*) from realtime.messages
  where topic in ('staff:44000000-0000-0000-0000-000000000002', 'local:43000000-0000-0000-0000-000000000002:kds')),
  0::bigint, 'other staff and other local receive nothing');

delete from realtime.messages;
update public.notifications set read_at = now() where id = '4f000000-0000-0000-0000-000000000001';
select is((select count(*) from realtime.messages), 0::bigint, 'notification update does not resend the notice');

select * from finish();
rollback;
