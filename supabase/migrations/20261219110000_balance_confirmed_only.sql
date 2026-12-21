-- El saldo solo cuenta lo que el mesero confirmó: un pedido QR "por confirmar" todavía puede rechazarse,
-- así que no se cobra ("Todo el saldo") ni aparece en "Tu cuenta" hasta que se confirme. Confirmado con producto (19/12/2026).
-- try_close_session ya mantiene abierta una mesa con pedidos por confirmar.

create or replace function private.session_balance(p_session uuid) returns bigint
language sql stable security definer set search_path = ''
as $$
  select (
    coalesce((
      select sum(i.unit_price_cents * i.qty)
      from public.order_items i
      where i.local_id = s.local_id and i.session_id = s.id
        and i.state not in ('anulado', 'rechazado')
        and not exists (select 1 from public.orders o where o.id = i.order_id and o.status = 'pending_confirmation')
    ), 0)
    - coalesce((
      select sum(case p.kind when 'payment' then p.amount_cents else -p.amount_cents end)
      from public.payments p
      where p.local_id = s.local_id and p.session_id = s.id
    ), 0)
  )::bigint
  from public.table_sessions s where s.id = p_session;
$$;

create or replace view public.session_balance_v with (security_invoker = true) as
select
  s.id as session_id,
  coalesce(i.total_cents, 0)::bigint as total_cents,
  coalesce(p.paid_cents, 0)::bigint as paid_cents,
  coalesce(p.refunded_cents, 0)::bigint as refunded_cents,
  (coalesce(i.total_cents, 0) - coalesce(p.paid_cents, 0) + coalesce(p.refunded_cents, 0))::bigint as balance_cents
from public.table_sessions s
left join lateral (
  select sum(item.unit_price_cents * item.qty) as total_cents
  from public.order_items item
  where item.local_id = s.local_id and item.session_id = s.id
    and item.state not in ('anulado', 'rechazado')
    and not exists (select 1 from public.orders o where o.id = item.order_id and o.status = 'pending_confirmation')
) i on true
left join lateral (
  select
    sum(payment.amount_cents) filter (where payment.kind = 'payment') as paid_cents,
    sum(payment.amount_cents) filter (where payment.kind = 'refund') as refunded_cents
  from public.payments payment
  where payment.local_id = s.local_id and payment.session_id = s.id
) p on true
where private.can_read_payments(s.local_id, s.id);

create or replace function public.get_account(p_session uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_session public.table_sessions;
  v_bal public.session_balance_v;
  v_qr text;
  v_items jsonb;
  v_fiscal jsonb;
begin
  if auth.uid() is null then perform private.fail('not_authenticated'); end if;
  select * into v_session from public.table_sessions where id = p_session;
  if not found or not private.is_session_device(p_session) then perform private.fail('forbidden'); end if;

  select * into v_bal from public.session_balance_v where session_id = p_session;
  select qr_payment_image_path into v_qr from public.locals where id = v_session.local_id;
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', i.id, 'dish_name', i.dish_name, 'portion_name', i.portion_name, 'unit_price_cents', i.unit_price_cents)
    order by i.created_at, i.id), '[]'::jsonb)
  into v_items
  from public.order_items i
  where i.session_id = p_session and i.state not in ('anulado', 'rechazado')
    and not exists (select 1 from public.orders o where o.id = i.order_id and o.status = 'pending_confirmation');
  select jsonb_build_object('nit_ci', f.nit_ci, 'razon_social', f.razon_social, 'phone', f.phone, 'phone_consent', f.phone_consent)
  into v_fiscal from public.fiscal_data f where f.session_id = p_session;

  return jsonb_build_object(
    'items', v_items,
    'total_cents', coalesce(v_bal.total_cents, 0),
    'paid_cents', coalesce(v_bal.paid_cents - v_bal.refunded_cents, 0),
    'balance_cents', coalesce(v_bal.balance_cents, 0),
    'qr_path', v_qr,
    'fiscal', v_fiscal);
end;
$$;
