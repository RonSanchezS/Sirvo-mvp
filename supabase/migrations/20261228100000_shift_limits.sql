-- Turnos: el dueño ya no recibe mesas al cerrar un turno, y cada local puede fijar una duración máxima.

alter table public.locals
  add column shift_max_hours integer check (shift_max_hours between 1 and 24); -- nulo = sin límite
grant update (shift_max_hours) on public.locals to authenticated;

create or replace view public.local_manager_settings_v with (security_barrier = true) as
select id, staff_code, timezone, order_mode, assignment_mode, day_close_time,
  ready_timeout_min, qr_payment_image_path, active, latitude, longitude, shift_max_hours
from public.locals
where private.has_role(id, array['dueno', 'encargado']) or private.is_sirvo_admin();

create or replace function private.audit_local_settings() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- El QR solo puede apuntar a un objeto de la carpeta de este mismo local.
  if new.qr_payment_image_path is not null
    and left(new.qr_payment_image_path, 37) <> new.id::text || '/' then
    perform private.fail('invalid_state');
  end if;
  perform private.audit(new.id, 'local_settings_update', 'local', new.id,
    jsonb_build_object('order_mode', old.order_mode, 'assignment_mode', old.assignment_mode,
      'day_close_time', old.day_close_time, 'ready_timeout_min', old.ready_timeout_min,
      'qr_payment_image_path', old.qr_payment_image_path, 'latitude', old.latitude, 'longitude', old.longitude,
      'shift_max_hours', old.shift_max_hours),
    jsonb_build_object('order_mode', new.order_mode, 'assignment_mode', new.assignment_mode,
      'day_close_time', new.day_close_time, 'ready_timeout_min', new.ready_timeout_min,
      'qr_payment_image_path', new.qr_payment_image_path, 'latitude', new.latitude, 'longitude', new.longitude,
      'shift_max_hours', new.shift_max_hours),
    null);
  return new;
end;
$$;
drop trigger audit_local_settings on public.locals;
create trigger audit_local_settings before update on public.locals
  for each row when (
    (old.order_mode, old.assignment_mode, old.day_close_time, old.ready_timeout_min, old.qr_payment_image_path,
      old.latitude, old.longitude, old.shift_max_hours)
    is distinct from
    (new.order_mode, new.assignment_mode, new.day_close_time, new.ready_timeout_min, new.qr_payment_image_path,
      new.latitude, new.longitude, new.shift_max_hours)
  ) execute function private.audit_local_settings();

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'mesa_abierta', 'por_confirmar', 'listo', 'llamado', 'retiro_vencido', 'alergeno_rechazado', 'suscripcion', 'cuenta', 'turno'
));

-- Cierra un turno ya bloqueado y pasa sus mesas abiertas a p_target. Sin destino, elige al encargado en turno, luego a
-- otro encargado y luego a un mesero en turno; nunca al dueño. Sin nadie, las mesas siguen siendo de quien cierra.
create function private.finish_shift(p_shift public.shifts, p_target uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_after public.shifts;
  v_target uuid := p_target;
  v_sessions uuid[];
begin
  if v_target is null then
    select c.id into v_target
    from (
      select st.id,
        exists (select 1 from public.staff_roles r where r.staff_id = st.id and r.local_id = st.local_id and r.role = 'encargado') as manager,
        exists (select 1 from public.staff_roles r where r.staff_id = st.id and r.local_id = st.local_id and r.role = 'mesero') as waiter,
        exists (select 1 from public.shifts sh where sh.staff_id = st.id and sh.ended_at is null) as on_shift
      from public.staff st
      where st.local_id = p_shift.local_id and st.active and st.id <> p_shift.staff_id
        and not exists (select 1 from public.staff_roles r where r.staff_id = st.id and r.local_id = st.local_id and r.role = 'dueno')
    ) c
    where c.manager or (c.waiter and c.on_shift)
    order by (c.manager and c.on_shift) desc, c.manager desc, random()
    limit 1;
  end if;

  with moved as (
    update public.table_sessions set assigned_staff_id = v_target
    where v_target is not null and local_id = p_shift.local_id
      and assigned_staff_id = p_shift.staff_id and status = 'open'
    returning id
  )
  select coalesce(array_agg(id order by id), '{}') into v_sessions from moved;

  update public.shifts set ended_at = now(), handed_over_to = v_target
  where id = p_shift.id
  returning * into v_after;

  perform private.audit(p_shift.local_id, 'close_shift', 'shift', p_shift.id,
    to_jsonb(p_shift), to_jsonb(v_after) || jsonb_build_object('sessions', to_jsonb(v_sessions)), p_reason);

  return jsonb_build_object('handed_over_to', v_target, 'sessions', cardinality(v_sessions));
end;
$$;
revoke all on function private.finish_shift(public.shifts, uuid, text) from public, anon, authenticated;

create or replace function public.close_shift(p_handover_to uuid default null) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_staff public.staff := private.my_staff();
  v_shift public.shifts;
begin
  select * into v_shift from public.shifts where staff_id = v_staff.id and ended_at is null for update;
  -- Doble toque o turno ya cerrado: no hay nada que traspasar.
  if not found then return null; end if;

  if p_handover_to is not null and (
    p_handover_to = v_staff.id
    or not exists (
      select 1 from public.staff st
      join public.staff_roles r on r.staff_id = st.id and r.local_id = st.local_id
      where st.id = p_handover_to and st.local_id = v_staff.local_id and st.active
        and r.role in ('mesero', 'encargado')
    )
    or exists (select 1 from public.staff_roles r
      where r.staff_id = p_handover_to and r.local_id = v_staff.local_id and r.role = 'dueno')
  ) then
    perform private.fail('invalid_state');
  end if;

  return private.finish_shift(v_shift, p_handover_to, null);
end;
$$;

-- Turnos olvidados: al llegar a la duración máxima del local se cierran solos, como si los cerrara la persona.
create function private.job_shift_limit() returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_shift public.shifts;
  v_result jsonb;
  v_moved integer;
begin
  for v_shift in
    select sh.* from public.shifts sh
    join public.locals l on l.id = sh.local_id
    where sh.ended_at is null and sh.started_at <= now() - make_interval(hours => l.shift_max_hours)
    order by sh.started_at
    for update of sh skip locked
  loop
    v_result := private.finish_shift(v_shift, null, 'duracion_maxima');
    v_moved := (v_result ->> 'sessions')::integer;
    perform private.notify(v_shift.local_id, v_shift.staff_id, 'turno', 'Tu turno se cerró',
      'Llegó a la duración máxima del local. Si sigues trabajando, comienza otro turno.', '/mesero');
    if v_moved > 0 then
      perform private.notify(v_shift.local_id, (v_result ->> 'handed_over_to')::uuid, 'turno',
        case v_moved when 1 then 'Recibiste 1 mesa' else 'Recibiste ' || v_moved || ' mesas' end,
        'Se cerró el turno de ' || (select name from public.staff where id = v_shift.staff_id) || '.', '/mesero');
    end if;
  end loop;
end;
$$;
revoke all on function private.job_shift_limit() from public, anon, authenticated;
select cron.schedule('sirvo-shift-limit', '*/5 * * * *', 'select private.job_shift_limit()');
