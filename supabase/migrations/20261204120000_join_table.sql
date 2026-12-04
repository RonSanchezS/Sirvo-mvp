-- SCRUM-21: el comensal (anónimo) o el personal se une a la mesa con su token QR o NFC.

-- Quién atiende una mesa nueva. Automática: el mesero con turno abierto y menos mesas abiertas. Zonas: quien
-- tiene la zona en el turno abierto. Respaldo: encargado en turno; si no, cualquier encargado o dueño activo.
create function private.pick_session_staff(p_local uuid, p_zone uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_staff uuid;
begin
  if (select assignment_mode from public.locals where id = p_local) = 'zonas' then
    if p_zone is not null then
      select za.staff_id into v_staff
      from public.zone_assignments za
      join public.shifts sh on sh.id = za.shift_id and sh.ended_at is null
      join public.staff st on st.id = za.staff_id and st.active
      where za.local_id = p_local and za.zone_id = p_zone;
    end if;
  else
    select st.id into v_staff
    from public.staff st
    join public.shifts sh on sh.staff_id = st.id and sh.ended_at is null
    join public.staff_roles r on r.staff_id = st.id and r.role = 'mesero'
    where st.local_id = p_local and st.active
    order by (select count(*) from public.table_sessions s
              where s.assigned_staff_id = st.id and s.status = 'open'), random()
    limit 1;
  end if;
  if v_staff is not null then return v_staff; end if;

  select st.id into v_staff
  from public.staff st
  join public.staff_roles r on r.staff_id = st.id and r.role in ('encargado', 'dueno')
  where st.local_id = p_local and st.active
  order by exists (select 1 from public.shifts sh where sh.staff_id = st.id and sh.ended_at is null) desc,
           (r.role = 'encargado') desc, random()
  limit 1;
  return v_staff;
end;
$$;

revoke all on function private.pick_session_staff(uuid, uuid) from public, anon, authenticated;

create function public.join_table(p_token text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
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

  select * into v_session from public.table_sessions where table_id = v_table.id and status = 'open';
  if not found then
    v_staff := private.pick_session_staff(v_local.id, v_table.zone_id);
    -- El índice único parcial decide la carrera: si otro dispositivo llegó antes, se lee su sesión.
    insert into public.table_sessions (local_id, table_id, status, opened_via, assigned_staff_id)
    values (v_local.id, v_table.id, 'open', v_via, v_staff)
    on conflict (table_id) where status = 'open' do nothing
    returning * into v_session;
    if found then
      if v_staff is not null then
        perform private.notify(v_local.id, v_staff, 'mesa_abierta', 'Mesa ' || v_table.number || ' abierta',
          'Un comensal abrió la mesa.', '/mesero');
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
    'needs_first_confirmation', not v_session.first_order_confirmed);
end;
$$;

revoke all on function public.join_table(text) from public, anon;
grant execute on function public.join_table(text) to authenticated;
