create function private.can_listen(p_topic text) returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_id uuid;
  v_local_id uuid;
begin
  if auth.uid() is null or p_topic is null or length(p_topic) > 50 then
    return false;
  end if;

  if p_topic ~ '^local:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}:kds$' then
    v_id := substring(p_topic from 7 for 36)::uuid;
    return private.has_role(v_id, array['dueno', 'encargado', 'mesero', 'cocina']);
  end if;

  if p_topic ~ '^staff:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    v_id := substring(p_topic from 7)::uuid;
    return exists (
      select 1
      from public.staff s
      where s.id = v_id
        and s.auth_user_id = (select auth.uid())
        and s.active
    );
  end if;

  if p_topic ~ '^session:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    v_id := substring(p_topic from 9)::uuid;

    select s.local_id
      into v_local_id
      from public.table_sessions s
      where s.id = v_id;

    return v_local_id is not null
      and (
        private.is_session_device(v_id)
        or private.is_local_staff(v_local_id)
      );
  end if;

  return false;
end;
$$;

revoke all on function private.can_listen(text) from public, anon, authenticated;
grant execute on function private.can_listen(text) to authenticated;

-- Realtime owns and already enables RLS on this table. Clients may receive
-- server-originated broadcasts, but no client INSERT policy is intentionally created.
create policy realtime_broadcast_subscribe on realtime.messages
  for select to authenticated
  using (
    extension = 'broadcast'
    and private.can_listen((select realtime.topic()))
  );
