-- Cobro "Por ítems": cada plato (una fila de order_items = una unidad, D7) se paga una sola vez.
-- La clave primaria por plato es lo que impide cobrarlo dos veces, también con dos meseros a la vez.
-- "Todo el saldo", "Partes iguales" y un monto a mano siguen en register_payment y no marcan platos.

create table public.payment_items (
  order_item_id uuid primary key,
  local_id uuid not null references public.locals (id),
  session_id uuid not null,
  payment_id uuid not null references public.payments (id),
  foreign key (local_id, session_id, order_item_id) references public.order_items (local_id, session_id, id)
);
create index payment_items_local_session_idx on public.payment_items (local_id, session_id);
create index payment_items_payment_idx on public.payment_items (payment_id);

alter table public.payment_items enable row level security;
revoke all on public.payment_items from public, anon, authenticated;
grant select on public.payment_items to authenticated;
-- Lo ve quien ve los pagos de la mesa (mismo criterio que session_balance_v).
create policy payment_items_read on public.payment_items for select to authenticated
  using (private.can_read_payments(local_id, session_id));

-- Cobra exactamente los platos elegidos: el monto sale de sus precios, no del celular.
create function public.register_item_payment(
  p_session uuid, p_method text, p_items uuid[], p_reference text, p_idempotency_key uuid
) returns public.payments
language plpgsql security definer set search_path = ''
as $$
declare
  v_session public.table_sessions;
  v_payment public.payments;
  v_items uuid[] := array(select distinct x from unnest(p_items) x where x is not null);
  v_amount bigint;
begin
  -- Reintento (D19): register_payment devuelve el pago ya guardado con sus propias validaciones.
  select * into v_payment from public.payments where idempotency_key = p_idempotency_key;
  if found then
    return public.register_payment(p_session, p_method, v_payment.amount_cents, p_reference, p_idempotency_key);
  end if;

  select * into v_session from public.table_sessions where id = p_session for update;
  if not found then perform private.fail('not_found'); end if;
  perform private.require_role(v_session.local_id, array['dueno', 'encargado', 'cajero', 'mesero']);
  -- Un reintento concurrente con la misma clave esperó el bloqueo: ahora ve el pago del primero (y sus platos ya marcados).
  select * into v_payment from public.payments where idempotency_key = p_idempotency_key;
  if found then
    return public.register_payment(p_session, p_method, v_payment.amount_cents, p_reference, p_idempotency_key);
  end if;
  if cardinality(v_items) not between 1 and 200 then perform private.fail('invalid_state'); end if;

  perform 1 from public.order_items where id = any (v_items) and session_id = p_session order by id for update;
  -- Solo platos de esta mesa que se cobran: ni anulados, ni rechazados, ni de un pedido sin confirmar.
  if (select count(*) from public.order_items i
      where i.id = any (v_items) and i.session_id = p_session and i.state not in ('anulado', 'rechazado')
        and not exists (select 1 from public.orders o where o.id = i.order_id and o.status = 'pending_confirmation'))
     <> cardinality(v_items) then
    perform private.fail('invalid_state');
  end if;
  if exists (select 1 from public.payment_items pi where pi.order_item_id = any (v_items)) then
    perform private.fail('item_already_paid');
  end if;

  select sum(i.unit_price_cents * i.qty) into v_amount from public.order_items i where i.id = any (v_items);
  v_payment := public.register_payment(p_session, p_method, v_amount, p_reference, p_idempotency_key);
  insert into public.payment_items (order_item_id, local_id, session_id, payment_id)
  select x, v_session.local_id, p_session, v_payment.id from unnest(v_items) x;
  return v_payment;
end;
$$;
revoke all on function public.register_item_payment(uuid, text, uuid[], text, uuid) from public, anon;
grant execute on function public.register_item_payment(uuid, text, uuid[], text, uuid) to authenticated;
