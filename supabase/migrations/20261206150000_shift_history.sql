-- SCRUM-34/F5.6: historial de las sesiones cerradas de mi turno abierto (RN-01), con la mesa, el total, lo cobrado
-- por método neto de devoluciones y la hora de cierre. RN-02: no hay propina. Sin turno abierto, no devuelve filas.
-- El filtro vive aquí (quién llama, vía private.my_staff) y no en el cliente.
create function public.shift_history()
returns table (session_id uuid, table_number integer, total_cents bigint, efectivo_cents bigint, qr_cents bigint, closed_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select s.id, t.number, coalesce(i.total, 0)::bigint, coalesce(p.efectivo, 0)::bigint, coalesce(p.qr, 0)::bigint, s.closed_at
  from private.my_staff() me
  join public.shifts sh on sh.local_id = me.local_id and sh.staff_id = me.id and sh.ended_at is null
  join public.table_sessions s on s.local_id = me.local_id and s.assigned_staff_id = me.id
    and s.status = 'closed' and s.closed_at >= sh.started_at
  join public.tables t on t.local_id = s.local_id and t.id = s.table_id
  -- Mismo total que session_balance_v: sin ítems anulados ni rechazados.
  left join lateral (
    select sum(oi.unit_price_cents * oi.qty) as total
    from public.order_items oi
    where oi.local_id = s.local_id and oi.session_id = s.id and oi.state not in ('anulado', 'rechazado')
  ) i on true
  left join lateral (
    select
      sum(case pa.kind when 'payment' then pa.amount_cents else -pa.amount_cents end) filter (where pa.method = 'efectivo') as efectivo,
      sum(case pa.kind when 'payment' then pa.amount_cents else -pa.amount_cents end) filter (where pa.method = 'qr') as qr
    from public.payments pa
    where pa.local_id = s.local_id and pa.session_id = s.id
  ) p on true
  order by s.closed_at desc;
$$;

revoke all on function public.shift_history() from public, anon;
grant execute on function public.shift_history() to authenticated;
