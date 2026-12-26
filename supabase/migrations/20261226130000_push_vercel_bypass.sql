-- Staging está detrás de la protección de Vercel: sin esta cabecera el POST del push recibe un 302 y no llega a la app.
-- El secreto de Vault 'vercel_bypass_secret' es opcional; sin él (production, local, CI) todo sigue igual.
create or replace function private.send_push(p_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
  v_bypass text;
begin
  if to_regclass('vault.decrypted_secrets') is null then return; end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'app_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'internal_webhook_secret';
  if coalesce(v_url, '') = '' or coalesce(v_secret, '') = '' then return; end if;
  select decrypted_secret into v_bypass from vault.decrypted_secrets where name = 'vercel_bypass_secret';

  perform net.http_post(
    url := rtrim(v_url, '/') || '/api/internal/push',
    body := jsonb_build_object('id', p_id),
    headers := jsonb_strip_nulls(jsonb_build_object('Content-Type', 'application/json', 'x-internal-secret', v_secret,
      'x-vercel-protection-bypass', nullif(v_bypass, ''))),
    timeout_milliseconds := 5000);
exception when others then
  -- Un fallo del push nunca deshace el pedido/llamado que generó el aviso; el job lo reintenta.
  raise warning 'send_push %: %', p_id, sqlerrm;
end;
$$;
revoke all on function private.send_push(uuid) from public, anon, authenticated;
