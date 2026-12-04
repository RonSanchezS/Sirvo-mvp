-- SCRUM-24/F3.6: llamar al mesero sin duplicados.
-- RN-01 un dispositivo solo tiene un llamado abierto; el reintento devuelve el existente sin avisar de nuevo.
-- RN-02 un llamado nuevo notifica al responsable con "Mesa N te llama".

create unique index waiter_calls_one_open_per_device_idx
  on public.waiter_calls (session_id, device_uid) where resolved_at is null;

create function public.call_waiter(p_session uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_session public.table_sessions;
  v_call public.waiter_calls;
  v_number integer;
begin
  if auth.uid() is null then perform private.fail('not_authenticated'); end if;

  select * into v_session from public.table_sessions where id = p_session and status = 'open';
  if not found or not private.is_session_device(p_session) then perform private.fail('forbidden'); end if;

  insert into public.waiter_calls (local_id, session_id, device_uid)
  values (v_session.local_id, p_session, auth.uid())
  on conflict (session_id, device_uid) where resolved_at is null do nothing
  returning * into v_call;
  if not found then
    select * into v_call from public.waiter_calls
    where session_id = p_session and device_uid = auth.uid() and resolved_at is null;
    return jsonb_build_object('call_id', v_call.id, 'created', false);
  end if;

  if v_session.assigned_staff_id is not null then
    select t.number into v_number from public.tables t where t.id = v_session.table_id;
    perform private.notify(v_session.local_id, v_session.assigned_staff_id, 'llamado', 'Mesa ' || v_number || ' te llama',
      'Un comensal pidió atención.', '/mesero');
  end if;
  return jsonb_build_object('call_id', v_call.id, 'created', true);
end;
$$;

revoke all on function public.call_waiter(uuid) from public, anon;
grant execute on function public.call_waiter(uuid) to authenticated;
