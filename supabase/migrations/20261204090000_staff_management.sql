-- SCRUM-16: gestión de personal por managers. Se llaman con la sesión del manager (auth.uid() queda en la auditoría);
-- las reglas de rol viven aquí y no en la app. Auth (usuario, clave, ban) lo aplica el servidor.

-- Valida que quien llama gestione a este miembro del personal y devuelve su fila.
-- Solo el dueño gestiona a un encargado; el dueño no se gestiona aquí; nadie se gestiona a sí mismo.
create function private.manageable_staff(p_staff_id uuid) returns public.staff
language plpgsql security definer set search_path = ''
as $$
declare
  v_staff public.staff;
begin
  select * into v_staff from public.staff where id = p_staff_id for update;
  if not found then perform private.fail('not_found'); end if;
  if not private.can_manage_writable_local(v_staff.local_id) then perform private.fail('forbidden'); end if;
  if v_staff.id = private.current_staff_id(v_staff.local_id) then perform private.fail('forbidden'); end if;
  if exists (select 1 from public.staff_roles where staff_id = v_staff.id and role = 'dueno') then
    perform private.fail('forbidden');
  end if;
  if exists (select 1 from public.staff_roles where staff_id = v_staff.id and role = 'encargado')
    and not private.has_role(v_staff.local_id, array['dueno']) then
    perform private.fail('forbidden');
  end if;
  return v_staff;
end;
$$;
revoke all on function private.manageable_staff(uuid) from public, anon, authenticated;

-- Fila provisional (sin Auth todavía). Solo el dueño puede asignar "encargado".
create function public.staff_create(p_id uuid, p_local uuid, p_name text, p_phone text, p_roles text[])
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.can_manage_writable_local(p_local) then perform private.fail('forbidden'); end if;
  if coalesce(cardinality(p_roles), 0) = 0
    or not p_roles <@ array['encargado', 'cajero', 'mesero', 'cocina'] then
    perform private.fail('invalid_state');
  end if;
  if 'encargado' = any (p_roles) and not private.has_role(p_local, array['dueno']) then
    perform private.fail('forbidden');
  end if;
  if btrim(coalesce(p_name, '')) = '' then perform private.fail('invalid_state'); end if;

  insert into public.staff (id, local_id, name, phone, login_kind, pin_must_change)
  values (p_id, p_local, btrim(p_name), p_phone, 'pin', true);
  insert into public.staff_roles (local_id, staff_id, role)
  select p_local, p_id, r from (select distinct unnest(p_roles) as r) x;
end;
$$;

create function public.staff_link_auth(p_id uuid, p_auth_user_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_staff public.staff;
begin
  select * into v_staff from public.staff where id = p_id and auth_user_id is null for update;
  if not found then perform private.fail('not_found'); end if;
  if not private.can_manage_writable_local(v_staff.local_id) then perform private.fail('forbidden'); end if;

  update public.staff set auth_user_id = p_auth_user_id where id = p_id;
  perform private.audit(v_staff.local_id, 'create_staff', 'staff', p_id, null,
    jsonb_build_object('roles', (select jsonb_agg(role order by role) from public.staff_roles where staff_id = p_id)), null);
end;
$$;

-- Compensación: borra la fila provisional si nunca se vinculó a Auth.
create function public.staff_discard(p_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_staff public.staff;
begin
  select * into v_staff from public.staff where id = p_id and auth_user_id is null for update;
  if not found then return; end if;
  if not private.can_manage_writable_local(v_staff.local_id) then perform private.fail('forbidden'); end if;
  delete from public.staff_roles where staff_id = p_id;
  delete from public.staff where id = p_id;
end;
$$;

create function public.staff_reset_pin(p_id uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_staff public.staff := private.manageable_staff(p_id);
begin
  if v_staff.login_kind <> 'pin' or not v_staff.active or v_staff.auth_user_id is null then
    perform private.fail('invalid_state');
  end if;
  update public.staff set locked = false, failed_pin_attempts = 0, pin_must_change = true where id = p_id;
  perform private.audit(v_staff.local_id, 'reset_pin', 'staff', p_id,
    jsonb_build_object('locked', v_staff.locked, 'failed_pin_attempts', v_staff.failed_pin_attempts),
    jsonb_build_object('locked', false, 'failed_pin_attempts', 0, 'pin_must_change', true), null);
  return v_staff.auth_user_id;
end;
$$;

create function public.staff_deactivate(p_id uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_staff public.staff := private.manageable_staff(p_id);
begin
  if not v_staff.active then perform private.fail('invalid_state'); end if;
  update public.staff set active = false where id = p_id;
  perform private.audit(v_staff.local_id, 'deactivate_staff', 'staff', p_id,
    jsonb_build_object('active', true), jsonb_build_object('active', false), null);
  return v_staff.auth_user_id;
end;
$$;

revoke all on function public.staff_create(uuid, uuid, text, text, text[]), public.staff_link_auth(uuid, uuid),
  public.staff_discard(uuid), public.staff_reset_pin(uuid), public.staff_deactivate(uuid) from public, anon;
grant execute on function public.staff_create(uuid, uuid, text, text, text[]), public.staff_link_auth(uuid, uuid),
  public.staff_discard(uuid), public.staff_reset_pin(uuid), public.staff_deactivate(uuid) to authenticated;
