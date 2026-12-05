-- SCRUM-33/F4.4: reaviso de ítems listos que esperan retiro (D25).
-- RN-01 solo 'listo' con ready_at más viejo que locals.ready_timeout_min.
-- RN-02 reaviso si nunca se avisó o si last_reminded_at ya tiene otro intervalo (una vez por intervalo).
-- RN-03 avisa al mesero asignado y a los meseros activos en turno, sin repetir destinatario.

create index order_items_listo_ready_idx on public.order_items (ready_at) where state = 'listo';

create function private.job_ready_timeout() returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_item record;
  v_staff uuid;
begin
  -- El UPDATE bloquea cada fila y revalida el WHERE: dos corridas solapadas no avisan dos veces.
  for v_item in
    update public.order_items oi set ready_overdue = true, last_reminded_at = now()
    from public.locals l, public.table_sessions s, public.tables t
    where l.id = oi.local_id and s.id = oi.session_id and t.id = s.table_id
      and oi.state = 'listo'
      and oi.ready_at < now() - make_interval(mins => l.ready_timeout_min)
      and (oi.last_reminded_at is null or oi.last_reminded_at < now() - make_interval(mins => l.ready_timeout_min))
    returning oi.local_id, oi.dish_name, l.ready_timeout_min, s.assigned_staff_id, t.number as table_number
  loop
    for v_staff in
      select v_item.assigned_staff_id where v_item.assigned_staff_id is not null
      union
      select st.id
      from public.staff st
      join public.staff_roles r on r.staff_id = st.id and r.role = 'mesero'
      join public.shifts sh on sh.staff_id = st.id and sh.ended_at is null
      where st.local_id = v_item.local_id and st.active
    loop
      perform private.notify(v_item.local_id, v_staff, 'retiro_vencido',
        'Mesa ' || v_item.table_number || ': ' || v_item.dish_name || ' espera retiro',
        'Lleva más de ' || v_item.ready_timeout_min || ' min listo. Retíralo en cocina.', '/mesero');
    end loop;
  end loop;
end;
$$;
revoke all on function private.job_ready_timeout() from public, anon, authenticated;
select cron.schedule('sirvo-ready-timeout', '* * * * *', 'select private.job_ready_timeout()');
