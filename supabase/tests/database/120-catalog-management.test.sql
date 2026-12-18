begin;
select plan(33);

insert into auth.users (id, aud, role, email, is_anonymous) values
  ('30000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'dueno30@example.invalid', false),
  ('30000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'coc30@example.invalid', false),
  ('30000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'enc30@example.invalid', false);
insert into public.organizations(id, name) values ('30000000-0000-0000-0000-0000000000a1', 'Org 30');
insert into public.locals(id, org_id, name, slug, staff_code) values
  ('30000000-0000-0000-0000-0000000000b1', '30000000-0000-0000-0000-0000000000a1', 'Local 30', 'local-30', 'AB3030'),
  ('30000000-0000-0000-0000-0000000000b2', '30000000-0000-0000-0000-0000000000a1', 'Local 30b', 'local-30b', 'AB3031');
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status)
select 'org', '30000000-0000-0000-0000-0000000000a1', id, 'mensual', 'active' from public.plans where key = 'entrada';
insert into public.staff(id, local_id, name, phone, auth_user_id, login_kind, pin_must_change, failed_pin_attempts, locked) values
  ('30000000-0000-0000-0000-0000000000c1', '30000000-0000-0000-0000-0000000000b1', 'Dueno', '70000301', '30000000-0000-0000-0000-000000000001', 'email', false, 0, false),
  ('30000000-0000-0000-0000-0000000000c2', '30000000-0000-0000-0000-0000000000b1', 'Cocina', '70000302', '30000000-0000-0000-0000-000000000002', 'pin', false, 0, false),
  ('30000000-0000-0000-0000-0000000000c3', '30000000-0000-0000-0000-0000000000b2', 'Enc otro', '70000303', '30000000-0000-0000-0000-000000000003', 'pin', false, 0, false);
insert into public.staff_roles(local_id, staff_id, role) values
  ('30000000-0000-0000-0000-0000000000b1', '30000000-0000-0000-0000-0000000000c1', 'dueno'),
  ('30000000-0000-0000-0000-0000000000b1', '30000000-0000-0000-0000-0000000000c2', 'cocina'),
  ('30000000-0000-0000-0000-0000000000b2', '30000000-0000-0000-0000-0000000000c3', 'encargado');
insert into public.categories(id, local_id, name, position, active) values
  ('30000000-0000-0000-0000-0000000000d1', '30000000-0000-0000-0000-0000000000b1', 'Platos', 0, true),
  ('30000000-0000-0000-0000-0000000000d2', '30000000-0000-0000-0000-0000000000b2', 'Otra', 0, true);

select is((select public from storage.buckets where id = 'dish-images'), true, 'bucket dish-images is public');

-- Dueño
set local role authenticated;
set local request.jwt.claims = '{"sub":"30000000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$select public.dish_create('30000000-0000-0000-0000-0000000000b1', '30000000-0000-0000-0000-0000000000d1',
  'Pique', 'Con papas', 20, '[{"name":"Entera","price_cents":2500},{"name":"Media","price_cents":1500}]'::jsonb)$$,
  'manager creates a dish with two portions');
select throws_ok($$select public.dish_create('30000000-0000-0000-0000-0000000000b1', '30000000-0000-0000-0000-0000000000d1',
  'Doble unica', null, null, '[{"name":"Única","price_cents":100},{"name":"única ","price_cents":200}]'::jsonb)$$,
  '23505', null, 'two portions with the same name are rejected');
select throws_ok($$insert into public.dish_portions(local_id, dish_id, name, price_cents, position)
  select local_id, id, 'Media', 900, 9 from public.dishes where name = 'Pique'$$,
  '23505', null, 'adding a portion with an existing name is rejected');
select throws_ok($$select public.dish_create('30000000-0000-0000-0000-0000000000b1', '30000000-0000-0000-0000-0000000000d1',
  'Sin porciones', null, null, '[]'::jsonb)$$, 'P0001', 'invalid_state', 'a dish without portions is rejected');
select throws_ok($$select public.dish_create('30000000-0000-0000-0000-0000000000b1', '30000000-0000-0000-0000-0000000000d1',
  'Precio malo', null, null, '[{"name":"Única","price_cents":-5}]'::jsonb)$$, 'P0001', 'invalid_state', 'negative price is rejected');
select throws_ok($$select public.dish_create('30000000-0000-0000-0000-0000000000b1', '30000000-0000-0000-0000-0000000000d1',
  'Cupo cero', null, 0, '[{"name":"Única","price_cents":100}]'::jsonb)$$, 'P0001', 'invalid_state', 'quota 0 is rejected');
select throws_ok($$select public.dish_create('30000000-0000-0000-0000-0000000000b1', '30000000-0000-0000-0000-0000000000d2',
  'Otra cat', null, null, '[{"name":"Única","price_cents":100}]'::jsonb)$$, 'P0001', 'not_found', 'category of another local is rejected');

reset role;
select is((select count(*) from public.dish_portions p join public.dishes d on d.id = p.dish_id where d.name = 'Pique'), 2::bigint,
  'the dish persisted with both portions');
select results_eq($$select p.name from public.dish_portions p join public.dishes d on d.id = p.dish_id
  where d.name = 'Pique' order by p.position$$, array['Entera'::text, 'Media'::text], 'portions keep their order');

set local role authenticated;
set local request.jwt.claims = '{"sub":"30000000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$insert into public.dish_extras(local_id, dish_id, name, price_cents)
  select local_id, id, 'Huevo', 300 from public.dishes where name = 'Pique'$$, 'manager adds an extra');
select lives_ok($$insert into public.dish_ingredients(local_id, dish_id, name)
  select local_id, id, 'Cebolla' from public.dishes where name = 'Pique'$$, 'manager adds a removable ingredient');
select lives_ok($$select public.dish_set_allergens((select id from public.dishes where name = 'Pique'), array['gluten', 'huevo'])$$,
  'manager sets allergens from the seeded list');
select throws_ok($$select public.dish_set_allergens((select id from public.dishes where name = 'Pique'), array['no-existe'])$$,
  'P0001', 'invalid_state', 'unknown allergen rejected');

-- RN-01: la última porción no se borra
select lives_ok($$delete from public.dish_portions where name = 'Media'$$, 'a non-last portion can be deleted');
select throws_ok($$delete from public.dish_portions where name = 'Entera'$$, 'P0001', 'invalid_state', 'the last portion cannot be deleted');
reset role;
select is((select count(*) from public.dish_portions p join public.dishes d on d.id = p.dish_id where d.name = 'Pique'), 1::bigint,
  'the last portion remains after the rejection');

-- RN-06: precio auditado y restricciones
set local role authenticated;
set local request.jwt.claims = '{"sub":"30000000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$update public.dish_portions set price_cents = 3000 where name = 'Entera'$$, 'manager changes a price');
select throws_ok($$update public.dish_portions set price_cents = -1 where name = 'Entera'$$, '23514', null, 'negative price update rejected');
select throws_ok($$update public.dishes set daily_quota = 0 where name = 'Pique'$$, '23514', null, 'quota 0 update rejected');
select throws_ok($$update public.dishes set image_path = '30000000-0000-0000-0000-0000000000b2/x.png' where name = 'Pique'$$,
  'P0001', 'invalid_state', 'image path of another local rejected');
select lives_ok($$update public.dishes set image_path = '30000000-0000-0000-0000-0000000000b1/x.png', available = false where name = 'Pique'$$,
  'image path in own folder and availability accepted');
select lives_ok($$insert into storage.objects(bucket_id, name, owner_id) values ('dish-images', '30000000-0000-0000-0000-0000000000b1/x.png', '30000000-0000-0000-0000-000000000001')$$,
  'manager uploads a dish image to own folder');
select throws_ok($$insert into storage.objects(bucket_id, name) values ('dish-images', '30000000-0000-0000-0000-0000000000b2/x.png')$$,
  '42501', null, 'manager cannot upload to another local folder');

-- Cocina no escribe
set local request.jwt.claims = '{"sub":"30000000-0000-0000-0000-000000000002","role":"authenticated"}';
select throws_ok($$select public.dish_create('30000000-0000-0000-0000-0000000000b1', '30000000-0000-0000-0000-0000000000d1',
  'Cocina', null, null, '[{"name":"Única","price_cents":100}]'::jsonb)$$, 'P0001', 'forbidden', 'kitchen cannot create dishes');
select throws_ok($$select public.dish_delete((select id from public.dishes where name = 'Pique'))$$, 'P0001', 'forbidden',
  'kitchen cannot delete dishes');
select throws_ok($$insert into storage.objects(bucket_id, name) values ('dish-images', '30000000-0000-0000-0000-0000000000b1/hack.png')$$,
  '42501', null, 'kitchen cannot upload');
select lives_ok($$update public.dish_portions set price_cents = 1 where name = 'Entera'$$, 'kitchen price update is a silent no-op');
select is((select count(*) from storage.objects where bucket_id = 'dish-images'), 1::bigint, 'dish images are readable by other roles');

-- Encargado de otro local
set local request.jwt.claims = '{"sub":"30000000-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok($$select public.dish_delete((select id from public.dishes where name = 'Pique'))$$, 'P0001', 'forbidden',
  'manager of another local cannot delete the dish');

reset role;
select ok(exists (select 1 from public.audit_log where action = 'price_change' and local_id = '30000000-0000-0000-0000-0000000000b1'
  and (before ->> 'price_cents') = '2500' and (after ->> 'price_cents') = '3000'
  and actor_staff_id = '30000000-0000-0000-0000-0000000000c1')
  and (select count(*) from public.audit_log where action = 'price_change') = 1
  and (select price_cents from public.dish_portions where name = 'Entera') = 3000,
  'price change audited with before/after and actor; kitchen change did nothing');

-- Borrar un plato completo
set local role authenticated;
set local request.jwt.claims = '{"sub":"30000000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$select public.dish_delete((select id from public.dishes where name = 'Pique'))$$, 'manager deletes a whole dish');
reset role;
select is((select count(*) from public.dishes d where d.name = 'Pique') + (select count(*) from public.dish_portions where local_id = '30000000-0000-0000-0000-0000000000b1')
  + (select count(*) from public.dish_extras where local_id = '30000000-0000-0000-0000-0000000000b1') + (select count(*) from public.dish_allergens where local_id = '30000000-0000-0000-0000-0000000000b1'), 0::bigint,
  'the dish and its children are gone');

select * from finish();
rollback;
