-- Fallas del uso diario: mesa trasladada, pedido por confirmar anulado y mesa desactivada con gente.

CREATE OR REPLACE FUNCTION public.join_table(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_table public.tables;
  v_local public.locals;
  v_via text;
  v_session public.table_sessions;
  v_staff uuid;
begin
  if auth.uid() is null then perform private.fail('not_authenticated'); end if;

  select * into v_table from public.tables where (qr_token = p_token or nfc_token = p_token) and active;
  if not found then perform private.fail('not_found'); end if;
  select * into v_local from public.locals where id = v_table.local_id and active;
  if not found then perform private.fail('not_found'); end if;
  if not private.is_anonymous() and private.current_staff_id(v_local.id) is null then
    perform private.fail('forbidden');
  end if;
  v_via := case when v_table.qr_token = p_token then 'qr' else 'nfc' end;

  -- El mesero trasladó la mesa de este dispositivo: al recargar con el QR viejo sigue en su sesión, no abre otra
  -- ni entra a la del grupo que se sentó después en la mesa vieja.
  select s.* into v_session from public.session_devices sd
  join public.table_sessions s on s.id = sd.session_id and s.status = 'open'
  where sd.device_uid = auth.uid() and sd.local_id = v_local.id
    and exists (select 1 from public.audit_log a where a.action = 'transfer_session' and a.entity_id = s.id
                and a.before ->> 'table_id' = v_table.id::text)
  order by s.opened_at desc limit 1;
  if found then
    select * into v_table from public.tables where id = v_session.table_id;
  else
    select * into v_session from public.table_sessions where table_id = v_table.id and status = 'open';
  end if;
  if v_session.id is null then
    v_staff := private.pick_session_staff(v_local.id, v_table.zone_id);
    -- El índice único parcial decide la carrera: si otro dispositivo llegó antes, se lee su sesión.
    insert into public.table_sessions (local_id, table_id, status, opened_via, assigned_staff_id)
    values (v_local.id, v_table.id, 'open', v_via, v_staff)
    on conflict (table_id) where status = 'open' do nothing
    returning * into v_session;
    if found then
      if v_staff is not null then
        perform private.notify(v_local.id, v_staff, 'mesa_abierta', 'Mesa ' || v_table.number || ' abierta',
          'Un comensal abrió la mesa.', '/mesero?sesion=' || v_session.id);
      end if;
    else
      select * into v_session from public.table_sessions where table_id = v_table.id and status = 'open';
    end if;
  end if;

  insert into public.session_devices (local_id, session_id, device_uid)
  values (v_local.id, v_session.id, auth.uid())
  on conflict do nothing;

  return jsonb_build_object(
    'session_id', v_session.id,
    'local_id', v_local.id,
    'local_name', v_local.name,
    'table_number', v_table.number,
    'opened_via', v_session.opened_via,
    'can_order', private.can_take_orders(v_local.id),
    'needs_first_confirmation', not v_session.first_order_confirmed,
    -- El menú ofrece compartir la ubicación solo si así el pedido entra directo.
    'location_check', v_local.latitude is not null and v_local.order_mode <> 'aprobacion'
      and v_session.opened_via <> 'nfc' and not private.device_trusted(v_session.id));
end;
$function$;

CREATE OR REPLACE FUNCTION private.try_close_session(p_session uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_local_id uuid;
begin
  select s.local_id into v_local_id
  from public.table_sessions s
  where s.id = p_session and s.status = 'open'
  for update;

  if found
    and private.session_balance(p_session) = 0
    and not exists (
      select 1 from public.order_items i
      where i.local_id = v_local_id and i.session_id = p_session
        and i.state in ('nuevo', 'preparando', 'listo')
    )
    and not exists (
      select 1 from public.orders o
      where o.local_id = v_local_id and o.session_id = p_session
        and o.status = 'pending_confirmation'
        -- Un pedido anulado plato por plato ya no espera a nadie.
        and exists (select 1 from public.order_items i where i.order_id = o.id and i.state = 'nuevo')
    )
  then
    update public.table_sessions
      set status = 'closed', closed_at = now()
      where id = p_session;
  end if;
end;
$function$;

-- Al desactivarla saldría del salón con la cuenta abierta: nadie podría atenderla ni cobrarla.
create function private.keep_open_table_active()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.table_sessions where table_id = new.id and status = 'open') then
    perform private.fail('invalid_state');
  end if;
  return new;
end;
$$;
revoke all on function private.keep_open_table_active() from public, anon, authenticated;
create trigger tables_keep_open_active before update of active on public.tables
  for each row when (old.active and not new.active) execute function private.keep_open_table_active();
