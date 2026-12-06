-- SCRUM-37/F6.1: reporte básico por día operativo (D15) para dueño y encargado (RN-01).
-- Cuenta solo pedidos `sent` (el otro estado, pending_confirmation, aún no llegó a cocina); un pedido se ubica en
-- el día operativo de su sent_at. Ítems y total excluyen anulados y rechazados, como session_balance.
-- Devuelve {days: [{day, orders, items, total_cents}], top: [{dish_id, dish_name, qty}]}; solo días con pedidos.
-- p_from > p_to, fechas nulas o más de 92 días responden invalid_range (evita escaneos grandes).
create function public.report_basic(p_local uuid, p_from date, p_to date)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_tz    text;
  v_close interval;
  v_start timestamptz;
  v_end   timestamptz;
  v_out   jsonb;
begin
  perform private.require_role(p_local, array['dueno', 'encargado']);
  if p_from is null or p_to is null or p_from > p_to or p_to - p_from > 91 then
    perform private.fail('invalid_range');
  end if;

  select l.timezone, l.day_close_time - time '00:00' into v_tz, v_close from public.locals l where l.id = p_local;
  -- El día operativo D empieza en D + day_close_time (hora local) y termina donde empieza D + 1.
  v_start := (p_from + v_close) at time zone v_tz;
  v_end   := (p_to + 1 + v_close) at time zone v_tz;

  with s as (
    select o.id, o.session_id, ((o.sent_at at time zone v_tz) - v_close)::date as day
    from public.orders o
    where o.local_id = p_local and o.status = 'sent' and o.sent_at >= v_start and o.sent_at < v_end
  ), i as (
    select o.day, oi.dish_id, oi.dish_name, oi.qty, oi.unit_price_cents, oi.created_at
    from s o
    join public.order_items oi on oi.local_id = p_local and oi.session_id = o.session_id and oi.order_id = o.id
    where oi.state not in ('anulado', 'rechazado')
  ), days as (
    select o.day, count(*) as orders,
      coalesce(sum(t.items), 0) as items, coalesce(sum(t.total), 0) as total_cents
    from s o
    left join lateral (
      select sum(i2.qty) as items, sum(i2.unit_price_cents * i2.qty) as total
      from public.order_items i2
      where i2.local_id = p_local and i2.session_id = o.session_id and i2.order_id = o.id and i2.state not in ('anulado', 'rechazado')
    ) t on true
    group by o.day
  ), ranked as (
    -- El nombre mostrado es el más reciente del plato; desempate por nombre y luego id (determinista).
    select i.dish_id, (array_agg(i.dish_name order by i.created_at desc))[1] as dish_name, sum(i.qty) as qty
    from i
    group by i.dish_id
    order by qty desc, dish_name, i.dish_id
    limit 10
  )
  select jsonb_build_object(
    'days', coalesce((select jsonb_agg(jsonb_build_object(
      'day', d.day, 'orders', d.orders, 'items', d.items, 'total_cents', d.total_cents) order by d.day) from days d), '[]'::jsonb),
    'top', coalesce((select jsonb_agg(jsonb_build_object(
      'dish_id', t.dish_id, 'dish_name', t.dish_name, 'qty', t.qty) order by t.qty desc, t.dish_name, t.dish_id) from ranked t), '[]'::jsonb)
  ) into v_out;
  return v_out;
end;
$$;

revoke all on function public.report_basic(uuid, date, date) from public, anon;
grant execute on function public.report_basic(uuid, date, date) to authenticated;

-- Rango por fecha de envío dentro del local (el reporte filtra por sent_at).
create index orders_local_sent_at_idx on public.orders (local_id, sent_at) where status = 'sent';
