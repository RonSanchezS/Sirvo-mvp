-- Estado «Por recoger» de la mesa (docs/plan-mesa-por-recoger.md, R1).

-- Sin grant de escritura: los permisos de tables son por columna y esta solo cambia por el trigger y clear_table.
alter table public.tables add column needs_clearing_since timestamptz;

-- old.table_id sirve para los dos casos: al cerrar es la mesa de la sesión; al trasladar, la que queda sucia.
create function private.mark_table_clearing() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.tables set needs_clearing_since = now()
   where id = old.table_id
     and exists (select 1 from public.order_items i where i.local_id = new.local_id and i.session_id = new.id);
  return null;
end;
$$;
revoke all on function private.mark_table_clearing() from public, anon, authenticated;

create trigger mark_table_clearing after update of status, table_id on public.table_sessions
  for each row when ((old.status = 'open' and new.status = 'closed') or old.table_id <> new.table_id)
  execute function private.mark_table_clearing();

create trigger notify_floor_tables after update of needs_clearing_since on public.tables
  for each row when (old.needs_clearing_since is distinct from new.needs_clearing_since)
  execute function private.notify_floor();

-- La llave foránea, al borrar una mesa, espera a sus sesiones con la mesa ya bloqueada: el orden inverso al de un cierre.
-- Rechazar antes, sin bloquear sesiones y con el mismo código de error, evita que ese interbloqueo aborte un cobro.
create function private.reject_used_table_delete() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.table_sessions where local_id = old.local_id and table_id = old.id) then
    raise exception using errcode = '23503', message = 'table has sessions';
  end if;
  return old;
end;
$$;
revoke all on function private.reject_used_table_delete() from public, anon, authenticated;
create trigger tables_reject_used_delete before delete on public.tables
  for each row execute function private.reject_used_table_delete();

create function public.clear_table(p_table uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_table public.tables;
begin
  -- no key: no frena a quien abre la mesa, cuya llave foránea la bloquea con for key share.
  select * into v_table from public.tables where id = p_table for no key update;
  if not found then perform private.fail('not_found'); end if;
  perform private.require_role(v_table.local_id, array['dueno', 'encargado', 'mesero']);
  if v_table.needs_clearing_since is null then
    return jsonb_build_object('table_id', v_table.id, 'changed', false);
  end if;

  update public.tables set needs_clearing_since = null where id = v_table.id;
  perform private.audit(v_table.local_id, 'clear_table', 'table', v_table.id,
    jsonb_build_object('needs_clearing_since', v_table.needs_clearing_since),
    jsonb_build_object('needs_clearing_since', null), null);
  return jsonb_build_object('table_id', v_table.id, 'changed', true);
end;
$$;

revoke all on function public.clear_table(uuid) from public, anon;
grant execute on function public.clear_table(uuid) to authenticated;
