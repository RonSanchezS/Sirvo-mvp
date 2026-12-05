-- SCRUM-30/F5.2: abrir y cerrar turno con traspaso de mesas (D11: la mesa es de table_sessions.assigned_staff_id).
-- RN-01 iniciar con un turno abierto no hace nada. RN-02 al cerrar, las sesiones abiertas pasan al elegido o, sin
-- elección, al encargado en turno y luego a cualquier encargado o dueño activo. RN-03 el cierre se audita.

-- shortcut: un solo local por persona (MVP, como /kds y save_push_subscription); con varios habría que recibir el local.
create function private.my_staff() returns public.staff
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_staff public.staff;
begin
  if auth.uid() is null then perform private.fail('not_authenticated'); end if;
  select * into v_staff from public.staff
    where auth_user_id = auth.uid() and active order by created_at limit 1;
  if not found then perform private.fail('forbidden'); end if;
  -- current_staff_id además exige el PIN ya cambiado.
  perform private.require_role(v_staff.local_id, array['dueno', 'encargado', 'cajero', 'mesero', 'cocina']);
  return v_staff;
end;
$$;
revoke all on function private.my_staff() from public, anon, authenticated;

create function public.start_shift() returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_staff public.staff := private.my_staff();
begin
  insert into public.shifts (local_id, staff_id) values (v_staff.local_id, v_staff.id)
  on conflict (staff_id) where ended_at is null do nothing;
end;
$$;
revoke all on function public.start_shift() from public, anon;
grant execute on function public.start_shift() to authenticated;

create function public.close_shift(p_handover_to uuid default null) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_staff public.staff := private.my_staff();
  v_shift public.shifts;
  v_after public.shifts;
  v_target uuid;
  v_sessions uuid[];
begin
  select * into v_shift from public.shifts where staff_id = v_staff.id and ended_at is null for update;
  -- Doble toque o turno ya cerrado: no hay nada que traspasar.
  if not found then return null; end if;

  if p_handover_to is not null then
    if p_handover_to = v_staff.id or not exists (
      select 1 from public.staff st
      join public.staff_roles r on r.staff_id = st.id and r.local_id = st.local_id
      where st.id = p_handover_to and st.local_id = v_staff.local_id and st.active
        and r.role in ('mesero', 'encargado', 'dueno')
    ) then
      perform private.fail('invalid_state');
    end if;
    v_target := p_handover_to;
  else
    select st.id into v_target
    from public.staff st
    join public.staff_roles r on r.staff_id = st.id and r.local_id = st.local_id and r.role in ('encargado', 'dueno')
    where st.local_id = v_staff.local_id and st.active and st.id <> v_staff.id
    order by (r.role = 'encargado'
              and exists (select 1 from public.shifts sh where sh.staff_id = st.id and sh.ended_at is null)) desc,
             (r.role = 'encargado') desc, random()
    limit 1;
  end if;

  -- Sin nadie más (p. ej. el único dueño cierra), las mesas siguen siendo suyas: nunca quedan sin responsable.
  with moved as (
    update public.table_sessions set assigned_staff_id = v_target
    where v_target is not null and local_id = v_staff.local_id
      and assigned_staff_id = v_staff.id and status = 'open'
    returning id
  )
  select coalesce(array_agg(id order by id), '{}') into v_sessions from moved;

  update public.shifts set ended_at = now(), handed_over_to = v_target
  where id = v_shift.id
  returning * into v_after;

  perform private.audit(v_staff.local_id, 'close_shift', 'shift', v_shift.id,
    to_jsonb(v_shift), to_jsonb(v_after) || jsonb_build_object('sessions', to_jsonb(v_sessions)), null);

  return jsonb_build_object('handed_over_to', v_target, 'sessions', cardinality(v_sessions));
end;
$$;
revoke all on function public.close_shift(uuid) from public, anon;
grant execute on function public.close_shift(uuid) to authenticated;
