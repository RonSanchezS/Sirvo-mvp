-- SCRUM-29/F5.1: push del mesero (D18).
-- RN-01 la suscripción la guarda la RPC tras el gesto del usuario.
-- RN-03 /api/internal/push suma attempts y pone sent_at; el job reintenta cada minuto (máx. 5, > 30 s).
-- RN-04 sin los secretos de Vault 'app_url' e 'internal_webhook_secret' (local/CI) no se envía nada.

create function public.save_push_subscription(
  p_endpoint text, p_p256dh text, p_auth text, p_user_agent text default null
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_staff public.staff;
begin
  if auth.uid() is null then perform private.fail('not_authenticated'); end if;
  -- shortcut: un solo local por persona (MVP, como /kds); con varios locales habría que recibir el local.
  select * into v_staff from public.staff
    where auth_user_id = auth.uid() and active order by created_at limit 1;
  if not found then perform private.fail('forbidden'); end if;

  -- Solo servicios de push conocidos: el servidor hace POST al endpoint, así no se usa para llegar a otros hosts (SSRF).
  if p_endpoint is null or length(p_endpoint) > 2048
     or p_endpoint !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/'
     or coalesce(length(p_p256dh), 0) not between 1 and 256
     or coalesce(length(p_auth), 0) not between 1 and 256 then
    perform private.fail('invalid_state');
  end if;

  -- El mismo navegador con otra persona logueada pasa a avisar a quien está ahora.
  insert into public.push_subscriptions (local_id, staff_id, endpoint, p256dh, auth, user_agent)
  values (v_staff.local_id, v_staff.id, p_endpoint, p_p256dh, p_auth, left(p_user_agent, 512))
  on conflict (endpoint) do update
    set local_id = excluded.local_id, staff_id = excluded.staff_id,
        p256dh = excluded.p256dh, auth = excluded.auth, user_agent = excluded.user_agent;
end;
$$;
revoke all on function public.save_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;

-- Encola el POST a /api/internal/push (pg_net lo envía tras el commit).
create function private.send_push(p_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  if to_regclass('vault.decrypted_secrets') is null then return; end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'app_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'internal_webhook_secret';
  if coalesce(v_url, '') = '' or coalesce(v_secret, '') = '' then return; end if;

  perform net.http_post(
    url := rtrim(v_url, '/') || '/api/internal/push',
    body := jsonb_build_object('id', p_id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-internal-secret', v_secret),
    timeout_milliseconds := 5000);
exception when others then
  -- Un fallo del push nunca deshace el pedido/llamado que generó el aviso; el job lo reintenta.
  raise warning 'send_push %: %', p_id, sqlerrm;
end;
$$;

create function private.push_notifications() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.send_push(new.id);
  return null;
end;
$$;

create trigger push_notifications after insert on public.notifications
  for each row execute function private.push_notifications();

create index notifications_push_pending_idx on public.notifications (created_at) where sent_at is null;

-- Ventana de 10 min: si la app no responde, attempts no sube; la ventana acota los reintentos (TTL 300 s).
create function private.job_push_retry() returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
begin
  for v_id in
    select id from public.notifications
    where sent_at is null and attempts < 5
      and created_at < now() - interval '30 seconds'
      and created_at > now() - interval '10 minutes'
  loop
    perform private.send_push(v_id);
  end loop;
end;
$$;

revoke all on function private.send_push(uuid) from public, anon, authenticated;
revoke all on function private.push_notifications() from public, anon, authenticated;
revoke all on function private.job_push_retry() from public, anon, authenticated;
select cron.schedule('sirvo-push-retry', '* * * * *', 'select private.job_push_retry()');

-- /api/internal/push usa la clave secreta (service_role).
grant select on public.notifications, public.push_subscriptions to service_role;
grant update (sent_at, attempts) on public.notifications to service_role;
grant delete on public.push_subscriptions to service_role;
