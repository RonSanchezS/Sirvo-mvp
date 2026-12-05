-- SCRUM-26/F4.2: lectura del KDS. RN-01 solo pedidos 'sent' e ítems nuevo/preparando/listo del día operativo.
-- La cocina no puede leer timezone/day_close_time del local (son de managers), por eso el corte del día va aquí.
-- Alérgenos con su nombre legible (RN-02: texto, no solo códigos). La usa también el modo TV (F4.3).

create function public.kds_items(p_local uuid)
returns table (
  id uuid, order_id uuid, table_number integer, order_at timestamptz,
  dish_name text, portion_name text, removed_ingredients text[], extras jsonb, notes text,
  allergens text[], allergy_note text, state text, ready_at timestamptz, ready_overdue boolean
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_role(p_local, array['cocina', 'encargado', 'dueno']);

  return query
  select oi.id, oi.order_id, t.number, coalesce(o.sent_at, o.created_at),
    oi.dish_name, oi.portion_name, oi.removed_ingredients, oi.extras, oi.notes,
    array(select a.name from public.allergens a where a.code = any (oi.allergens) order by a.name),
    oi.allergy_note, oi.state, oi.ready_at, oi.ready_overdue
  from public.order_items oi
  join public.orders o on o.id = oi.order_id and o.status = 'sent'
  join public.table_sessions s on s.id = oi.session_id
  join public.tables t on t.id = s.table_id
  where oi.local_id = p_local
    and oi.state in ('nuevo', 'preparando', 'listo')
    and oi.created_at >= private.business_day_start(p_local)
  order by coalesce(o.sent_at, o.created_at), o.id, oi.created_at, oi.id;
end;
$$;

revoke all on function public.kds_items(uuid) from public, anon;
grant execute on function public.kds_items(uuid) to authenticated;
