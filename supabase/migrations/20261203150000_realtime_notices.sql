-- F1.7: avisos mínimos de tiempo real (D17). Broadcast privado vía realtime.send.
-- Operativos: {type, id} sin datos personales (RN-01). Notificación: añade kind/title/body/url (RN-03).
-- Tópicos: session:<id>, local:<id>:kds (solo pedidos 'sent', RN-02), staff:<staff_id> (el que autoriza can_listen).

create function private.notify_session_table() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_session_id uuid;
begin
  -- IF y no CASE: plpgsql resuelve cada campo al ejecutar la rama, y table_sessions no tiene session_id.
  if tg_table_name = 'table_sessions' then
    v_session_id := new.id;
  else
    v_session_id := new.session_id;
  end if;
  perform realtime.send(
    jsonb_build_object('type', tg_table_name, 'id', new.id), 'change', 'session:' || v_session_id, true);
  return null;
end;
$$;

create function private.notify_orders() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform realtime.send(
    jsonb_build_object('type', 'orders', 'id', new.id), 'change', 'session:' || new.session_id, true);
  if new.status = 'sent' and (tg_op = 'INSERT' or old.status is distinct from 'sent') then
    perform realtime.send(
      jsonb_build_object('type', 'orders', 'id', new.id), 'change', 'local:' || new.local_id || ':kds', true);
  end if;
  return null;
end;
$$;

create function private.notify_order_items() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform realtime.send(
    jsonb_build_object('type', 'order_items', 'id', new.id), 'change', 'session:' || new.session_id, true);
  if exists (select 1 from public.orders o where o.id = new.order_id and o.status = 'sent') then
    perform realtime.send(
      jsonb_build_object('type', 'order_items', 'id', new.id), 'change', 'local:' || new.local_id || ':kds', true);
  end if;
  return null;
end;
$$;

-- Solo en INSERT: los UPDATE posteriores (sent_at, attempts, read_at) no deben repetir el aviso.
create function private.notify_notifications() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform realtime.send(
    jsonb_build_object(
      'type', 'notification', 'id', new.id, 'kind', new.kind,
      'title', new.title, 'body', new.body, 'url', new.url),
    'notification', 'staff:' || new.staff_id, true);
  return null;
end;
$$;

revoke all on function private.notify_session_table() from public, anon, authenticated;
revoke all on function private.notify_orders() from public, anon, authenticated;
revoke all on function private.notify_order_items() from public, anon, authenticated;
revoke all on function private.notify_notifications() from public, anon, authenticated;

create trigger notify_table_sessions after insert or update on public.table_sessions
  for each row execute function private.notify_session_table();
create trigger notify_payments after insert or update on public.payments
  for each row execute function private.notify_session_table();
create trigger notify_waiter_calls after insert or update on public.waiter_calls
  for each row execute function private.notify_session_table();
create trigger notify_orders after insert or update on public.orders
  for each row execute function private.notify_orders();
create trigger notify_order_items after insert or update on public.order_items
  for each row execute function private.notify_order_items();
create trigger notify_notifications after insert on public.notifications
  for each row execute function private.notify_notifications();
