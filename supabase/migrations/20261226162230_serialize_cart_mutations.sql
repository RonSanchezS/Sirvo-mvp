-- Como submit_order, bloquea primero la sesión y luego el dispositivo.
-- Así una edición de otra pestaña espera antes de bloquear platos o filas del carrito.
create or replace function private.cart_local(p_session uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_local uuid;
begin
  if auth.uid() is null then perform private.fail('not_authenticated'); end if;
  select s.local_id into v_local
  from public.table_sessions s
  where s.id = p_session and s.status = 'open'
  for share;
  if not found then perform private.fail('forbidden'); end if;

  perform 1 from public.session_devices
  where session_id = p_session and device_uid = auth.uid()
  for no key update;
  if not found then perform private.fail('forbidden'); end if;

  perform private.require_writable(v_local);
  return v_local;
end;
$$;
