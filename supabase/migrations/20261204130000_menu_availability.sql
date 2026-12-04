-- SCRUM-20/F3.2: disponibilidad en vivo del menú (RN-01).
-- remaining = cupo - ítems vendidos del día operativo (no anulados ni rechazados) - reservas vigentes del carrito.
-- Sin cupo: remaining es null y available depende solo del interruptor del plato.
-- Solo lee un dispositivo de una sesión abierta de ese local, o su personal.

create function public.menu_availability(p_local uuid)
returns table (dish_id uuid, available boolean, remaining integer)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null then perform private.fail('not_authenticated'); end if;
  if not (
    private.is_local_staff(p_local)
    or exists (
      select 1
      from public.session_devices sd
      join public.table_sessions s on s.id = sd.session_id and s.local_id = sd.local_id
      where sd.local_id = p_local and sd.device_uid = auth.uid() and s.status = 'open'
    )
  ) then
    perform private.fail('forbidden');
  end if;

  return query
  select q.id, q.on_switch and (q.left_qty is null or q.left_qty > 0), q.left_qty
  from (
    select d.id, d.available as on_switch,
      case when d.daily_quota is null then null else greatest(
        d.daily_quota
        - (select count(*) from public.order_items oi
           where oi.local_id = d.local_id and oi.dish_id = d.id
             and oi.state not in ('anulado', 'rechazado')
             and oi.created_at >= private.business_day_start(d.local_id))::integer
        - (select coalesce(sum(ci.qty), 0) from public.cart_items ci
           where ci.local_id = d.local_id and ci.dish_id = d.id and ci.reserved_until > now())::integer,
        0) end as left_qty
    from public.dishes d
    join public.categories c on c.id = d.category_id and c.local_id = d.local_id
    where d.local_id = p_local and d.active and c.active
  ) q;
end;
$$;

revoke all on function public.menu_availability(uuid) from public, anon;
grant execute on function public.menu_availability(uuid) to authenticated;
