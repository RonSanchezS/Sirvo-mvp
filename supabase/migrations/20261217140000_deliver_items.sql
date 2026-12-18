-- Entregar en bloque ("Marcar todos entregados"): una sola llamada para varios ítems listos.
-- Usa deliver_item por cada uno (mismos permisos, auditoría y cierre de sesión D13). Solo entrega los que siguen
-- en 'listo': si otro dispositivo ya entregó o anuló alguno entretanto, ese se omite en vez de fallar todo el bloque.

create function public.deliver_items(p_items uuid[]) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_item public.order_items;
  v_delivered integer := 0;
begin
  if auth.uid() is null then perform private.fail('not_authenticated'); end if;
  if p_items is null or cardinality(p_items) = 0 or cardinality(p_items) > 200 then perform private.fail('invalid_state'); end if;

  for v_item in
    select * from public.order_items where id = any (p_items) order by id for update
  loop
    perform private.require_role(v_item.local_id, array['dueno', 'encargado', 'mesero']);
    if v_item.state = 'listo' then
      perform public.deliver_item(v_item.id);
      v_delivered := v_delivered + 1;
    end if;
  end loop;
  return jsonb_build_object('delivered', v_delivered);
end;
$$;

revoke all on function public.deliver_items(uuid[]) from public, anon;
grant execute on function public.deliver_items(uuid[]) to authenticated;
