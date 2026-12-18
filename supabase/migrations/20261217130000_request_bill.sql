-- "Pedir la cuenta" avisa al mesero. Es un llamado más (waiter_calls) con kind = 'cuenta': reutiliza la grilla
-- ("Llamando"), el botón "Atendido", el aviso en vivo y el push. Un dispositivo puede tener abiertos a la vez
-- un llamado de atención y uno de cuenta; cada uno sigue siendo idempotente (RN-01 de F3.6).

alter table public.waiter_calls
  add column kind text not null default 'atencion' check (kind in ('atencion', 'cuenta'));

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'mesa_abierta', 'por_confirmar', 'listo', 'llamado', 'retiro_vencido', 'alergeno_rechazado', 'suscripcion', 'cuenta'
));

drop index public.waiter_calls_one_open_per_device_idx;
create unique index waiter_calls_one_open_per_device_idx
  on public.waiter_calls (session_id, device_uid, kind) where resolved_at is null;

drop function public.call_waiter(uuid);
create function public.call_waiter(p_session uuid, p_kind text default 'atencion') returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_session public.table_sessions;
  v_call public.waiter_calls;
  v_number integer;
begin
  if auth.uid() is null then perform private.fail('not_authenticated'); end if;
  if p_kind is null or p_kind not in ('atencion', 'cuenta') then perform private.fail('invalid_state'); end if;

  select * into v_session from public.table_sessions where id = p_session and status = 'open';
  if not found or not private.is_session_device(p_session) then perform private.fail('forbidden'); end if;

  insert into public.waiter_calls (local_id, session_id, device_uid, kind)
  values (v_session.local_id, p_session, auth.uid(), p_kind)
  on conflict (session_id, device_uid, kind) where resolved_at is null do nothing
  returning * into v_call;
  if not found then
    select * into v_call from public.waiter_calls
    where session_id = p_session and device_uid = auth.uid() and kind = p_kind and resolved_at is null;
    return jsonb_build_object('call_id', v_call.id, 'created', false);
  end if;

  if v_session.assigned_staff_id is not null then
    select t.number into v_number from public.tables t where t.id = v_session.table_id;
    if p_kind = 'cuenta' then
      perform private.notify(v_session.local_id, v_session.assigned_staff_id, 'cuenta', 'Mesa ' || v_number || ' pide la cuenta',
        'Un comensal quiere pagar.', '/mesero?sesion=' || p_session);
    else
      perform private.notify(v_session.local_id, v_session.assigned_staff_id, 'llamado', 'Mesa ' || v_number || ' te llama',
        'Un comensal pidió atención.', '/mesero?sesion=' || p_session);
    end if;
  end if;
  return jsonb_build_object('call_id', v_call.id, 'created', true);
end;
$$;

revoke all on function public.call_waiter(uuid, text) from public, anon;
grant execute on function public.call_waiter(uuid, text) to authenticated;
