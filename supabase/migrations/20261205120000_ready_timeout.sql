-- SCRUM-33/F4.4: reaviso de ítems listos que esperan retiro (D25).
-- RN-01 solo 'listo' con ready_at más viejo que locals.ready_timeout_min.
-- RN-02 reaviso si nunca se avisó o si last_reminded_at ya tiene otro intervalo (una vez por intervalo).
-- RN-03 avisa a los meseros activos en turno (incluye al asignado solo si lo está), sin repetir destinatario.
--       Si no hay ninguno, avisa a los encargados activos; si tampoco hay, solo marca el vencimiento.

create index order_items_listo_ready_idx on public.order_items (ready_at) where state = 'listo';

create function private.job_ready_timeout() returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_item record;
  v_staff uuid;
  v_title text;
  v_body text;
begin
  -- El UPDATE bloquea cada fila y revalida el WHERE: dos corridas solapadas no avisan dos veces.
  for v_item in
    update public.order_items oi set ready_overdue = true, last_reminded_at = now()
    from public.locals l, public.table_sessions s, public.tables t
    where l.id = oi.local_id and s.id = oi.session_id and t.id = s.table_id
      and oi.state = 'listo'
      and oi.ready_at < now() - make_interval(mins => l.ready_timeout_min)
      and (oi.last_reminded_at is null or oi.last_reminded_at < now() - make_interval(mins => l.ready_timeout_min))
    returning oi.local_id, oi.dish_name, l.ready_timeout_min, t.number as table_number
  loop
    v_title := 'Mesa ' || v_item.table_number || ': ' || v_item.dish_name || ' espera retiro';
    v_body := 'Lleva más de ' || v_item.ready_timeout_min || ' min listo. Retíralo en cocina.';
    for v_staff in
      select st.id from public.staff st
      where st.local_id = v_item.local_id and st.active
        and exists (select 1 from public.staff_roles r where r.staff_id = st.id and r.local_id = st.local_id and r.role = 'mesero')
        and exists (select 1 from public.shifts sh where sh.staff_id = st.id and sh.ended_at is null)
    loop
      perform private.notify(v_item.local_id, v_staff, 'retiro_vencido', v_title, v_body, '/mesero');
    end loop;
    -- FOUND queda en false si el FOR no avisó a nadie.
    if not found then
      for v_staff in
        select st.id from public.staff st
        where st.local_id = v_item.local_id and st.active
          and exists (select 1 from public.staff_roles r where r.staff_id = st.id and r.local_id = st.local_id and r.role = 'encargado')
      loop
        perform private.notify(v_item.local_id, v_staff, 'retiro_vencido', v_title, v_body, '/mesero');
      end loop;
    end if;
  end loop;
end;
$$;
revoke all on function private.job_ready_timeout() from public, anon, authenticated;
select cron.schedule('sirvo-ready-timeout', '* * * * *', 'select private.job_ready_timeout()');
