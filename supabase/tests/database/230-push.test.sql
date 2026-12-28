begin;
select plan(26);

-- u1 -> c01 y u2 -> c02 son personal activo del local; u3 no es personal.
insert into auth.users (id, aud, role, email) values
  ('a3000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-a3@example.invalid'),
  ('a3000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'u2-a3@example.invalid'),
  ('a3000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'u3-a3@example.invalid');
insert into public.organizations(id, name) values ('a3000000-0000-0000-0000-000000000a01', 'Org a3');
insert into public.locals(id, org_id, name, slug, staff_code) values
  ('a3000000-0000-0000-0000-000000000b01', 'a3000000-0000-0000-0000-000000000a01', 'Local a3', 'local-a3', 'PS2900');
insert into public.staff(id, local_id, name, phone, login_kind, auth_user_id, active) values
  ('a3000000-0000-0000-0000-000000000c01', 'a3000000-0000-0000-0000-000000000b01', 'Mesero 1', '92900001', 'pin', 'a3000000-0000-0000-0000-000000000001', true),
  ('a3000000-0000-0000-0000-000000000c02', 'a3000000-0000-0000-0000-000000000b01', 'Mesero 2', '92900002', 'pin', 'a3000000-0000-0000-0000-000000000002', true);
insert into public.staff_roles(local_id, staff_id, role) values
  ('a3000000-0000-0000-0000-000000000b01', 'a3000000-0000-0000-0000-000000000c01', 'mesero'),
  ('a3000000-0000-0000-0000-000000000b01', 'a3000000-0000-0000-0000-000000000c02', 'mesero');

-- Instalación.
select ok(has_function_privilege('authenticated', 'public.save_push_subscription(text, text, text, text)', 'execute'),
  'authenticated can save a subscription');
select is(has_function_privilege('anon', 'public.save_push_subscription(text, text, text, text)', 'execute'), false,
  'anon cannot save a subscription');
select is(has_function_privilege('authenticated', 'private.send_push(uuid)', 'execute'), false,
  'authenticated cannot enqueue a push');
select is(has_function_privilege('authenticated', 'private.job_push_retry()', 'execute'), false,
  'authenticated cannot run the retry job');
select is((select count(*)::int from cron.job where jobname = 'sirvo-push-retry'
  and schedule = '* * * * *' and command = 'select private.job_push_retry()'), 1, 'RN-03: the retry job runs every minute');
select is((select count(*)::int from pg_trigger where not tgisinternal and tgname = 'push_notifications'
  and tgrelid = 'public.notifications'::regclass), 1, 'the push trigger is installed on notifications');

-- CA-01: guardar la suscripción (idempotente por endpoint).
set local role authenticated;
set local request.jwt.claims = '{"sub":"a3000000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.save_push_subscription('https://fcm.googleapis.com/fcm/send/ep1', 'p1', 'a1', 'UA test');
reset role;
select is((select local_id::text || ':' || staff_id::text || ':' || p256dh || ':' || auth || ':' || user_agent
  from public.push_subscriptions where endpoint = 'https://fcm.googleapis.com/fcm/send/ep1'),
  'a3000000-0000-0000-0000-000000000b01:a3000000-0000-0000-0000-000000000c01:p1:a1:UA test',
  'CA-01: the subscription is saved for the caller''s staff');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a3000000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.save_push_subscription('https://fcm.googleapis.com/fcm/send/ep1', 'p2', 'a2', null);
reset role;
select is((select count(*)::int from public.push_subscriptions where endpoint = 'https://fcm.googleapis.com/fcm/send/ep1' and p256dh = 'p2' and auth = 'a2'), 1,
  'saving the same endpoint again updates its keys without duplicating');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a3000000-0000-0000-0000-000000000002","role":"authenticated"}';
select public.save_push_subscription('https://fcm.googleapis.com/fcm/send/ep1', 'p3', 'a3', null);
reset role;
select is((select staff_id from public.push_subscriptions where endpoint = 'https://fcm.googleapis.com/fcm/send/ep1'),
  'a3000000-0000-0000-0000-000000000c02'::uuid, 'a device used by another waiter now notifies that waiter');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a3000000-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok($$select public.save_push_subscription('https://fcm.googleapis.com/fcm/send/ep9', 'p', 'a', null)$$,
  'P0001', 'forbidden', 'a user who is not staff is rejected');
set local request.jwt.claims = '{}';
select throws_ok($$select public.save_push_subscription('https://fcm.googleapis.com/fcm/send/ep9', 'p', 'a', null)$$,
  'P0001', 'not_authenticated', 'no identity is rejected');
set local request.jwt.claims = '{"sub":"a3000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.save_push_subscription('http://fcm.googleapis.com/fcm/send/ep9', 'p', 'a', null)$$,
  'P0001', 'invalid_state', 'a non-https endpoint is rejected');
select throws_ok($$select public.save_push_subscription('https://evil.example.test/fcm.googleapis.com/', 'p', 'a', null)$$,
  'P0001', 'invalid_state', 'an endpoint outside the known push services is rejected (SSRF)');
select throws_ok($$select public.save_push_subscription('https://fcm.googleapis.com/fcm/send/ep9', '', 'a', null)$$,
  'P0001', 'invalid_state', 'empty keys are rejected');
set local role anon;
select throws_ok($$select public.save_push_subscription('https://fcm.googleapis.com/fcm/send/ep9', 'p', 'a', null)$$,
  '42501', null, 'the anon role cannot execute save_push_subscription');
reset role;

-- RN-04: sin secretos en Vault (local/CI) no se encola nada.
-- n1 reciente; n3 pendiente de hace 1 min; n4 con 5 intentos; n5 ya enviada; n7 de hace 11 min.
insert into public.notifications (id, local_id, staff_id, kind, title, body, url, created_at, sent_at, attempts) values
  ('a3000000-0000-0000-0000-000000000d01', 'a3000000-0000-0000-0000-000000000b01', 'a3000000-0000-0000-0000-000000000c01', 'llamado', 'Mesa 1 te llama', 'b', '/mesero', now(), null, 0),
  ('a3000000-0000-0000-0000-000000000d03', 'a3000000-0000-0000-0000-000000000b01', 'a3000000-0000-0000-0000-000000000c01', 'llamado', 'Mesa 3 te llama', 'b', '/mesero', now() - interval '1 minute', null, 2),
  ('a3000000-0000-0000-0000-000000000d04', 'a3000000-0000-0000-0000-000000000b01', 'a3000000-0000-0000-0000-000000000c01', 'llamado', 'Mesa 4 te llama', 'b', '/mesero', now() - interval '1 minute', null, 5),
  ('a3000000-0000-0000-0000-000000000d05', 'a3000000-0000-0000-0000-000000000b01', 'a3000000-0000-0000-0000-000000000c01', 'llamado', 'Mesa 5 te llama', 'b', '/mesero', now() - interval '1 minute', now(), 1),
  ('a3000000-0000-0000-0000-000000000d07', 'a3000000-0000-0000-0000-000000000b01', 'a3000000-0000-0000-0000-000000000c01', 'llamado', 'Mesa 7 te llama', 'b', '/mesero', now() - interval '11 minutes', null, 0);
select is((select count(*)::int from net.http_request_queue where encode(body, 'escape') like '%a3000000-0000-0000-0000-000000000d0%'), 0,
  'RN-04: without app_url in Vault nothing is enqueued');

-- Con los secretos, el insert encola un POST autenticado a /api/internal/push.
do $$ begin
  perform vault.create_secret('https://app.example.test/', 'app_url');
  perform vault.create_secret('test-only-secret', 'internal_webhook_secret');
end $$;
insert into public.notifications (id, local_id, staff_id, kind, title, body, url) values
  ('a3000000-0000-0000-0000-000000000d02', 'a3000000-0000-0000-0000-000000000b01', 'a3000000-0000-0000-0000-000000000c01', 'llamado', 'Mesa 2 te llama', 'b', '/mesero');
select is((select count(*)::int from net.http_request_queue where url = 'https://app.example.test/api/internal/push'
  and encode(body, 'escape') like '%a3000000-0000-0000-0000-000000000d02%'), 1,
  'D18: an inserted notification enqueues one POST to /api/internal/push');
select is((select method || ':' || (headers ->> 'x-internal-secret') from net.http_request_queue
  where encode(body, 'escape') like '%a3000000-0000-0000-0000-000000000d02%'), 'POST:test-only-secret',
  'RN-02: the POST carries the internal secret header');

-- La protección de Vercel (solo staging) se salta con una cabecera opcional.
select is((select headers ? 'x-vercel-protection-bypass' from net.http_request_queue
  where encode(body, 'escape') like '%a3000000-0000-0000-0000-000000000d02%'), false,
  'without vercel_bypass_secret the bypass header is not sent');
do $$ begin
  perform vault.create_secret('test-only-bypass', 'vercel_bypass_secret');
  perform private.send_push('a3000000-0000-0000-0000-000000000d99');
end $$;
select is((select (headers ->> 'x-vercel-protection-bypass') || ':' || (headers ->> 'x-internal-secret') from net.http_request_queue
  where encode(body, 'escape') like '%a3000000-0000-0000-0000-000000000d99%'), 'test-only-bypass:test-only-secret',
  'with vercel_bypass_secret the POST carries the bypass header');

-- RN-03: el job reintenta solo pendientes con < 5 intentos, de más de 30 s y menos de 10 min.
select private.job_push_retry();
select is((select count(*)::int from net.http_request_queue where encode(body, 'escape') like '%a3000000-0000-0000-0000-000000000d03%'), 1,
  'CA-02: a pending notification older than 30 s with attempts < 5 is retried');
select is((select count(*)::int from net.http_request_queue where encode(body, 'escape') like '%a3000000-0000-0000-0000-000000000d04%'
  or encode(body, 'escape') like '%a3000000-0000-0000-0000-000000000d05%'
  or encode(body, 'escape') like '%a3000000-0000-0000-0000-000000000d07%'), 0,
  'CA-02: 5 attempts, already sent or older than 10 min are not retried');
select is((select count(*)::int from net.http_request_queue where encode(body, 'escape') like '%a3000000-0000-0000-0000-000000000d01%'
  or encode(body, 'escape') like '%a3000000-0000-0000-0000-000000000d02%'), 1,
  'RN-03: notifications younger than 30 s are not retried');

-- El endpoint (service_role) solo puede marcar el envío y borrar suscripciones vencidas.
select ok(has_column_privilege('service_role', 'public.notifications', 'sent_at', 'update')
  and has_column_privilege('service_role', 'public.notifications', 'attempts', 'update'),
  'service_role updates sent_at and attempts');
select ok(has_table_privilege('service_role', 'public.push_subscriptions', 'delete'),
  'service_role deletes expired subscriptions');
select is(has_table_privilege('authenticated', 'public.push_subscriptions', 'insert'), false,
  'authenticated cannot write subscriptions directly');

select * from finish();
rollback;
