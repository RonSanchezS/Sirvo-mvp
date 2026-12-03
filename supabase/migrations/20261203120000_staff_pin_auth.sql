-- F1.5: contadores de PIN y bloqueo. Solo las llama el servidor con la clave secreta (service_role).
create function public.staff_pin_failed(p_staff_id uuid) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_before public.staff;
  v_after  public.staff;
begin
  select * into v_before from public.staff where id = p_staff_id for update;
  if not found then perform private.fail('not_found'); end if;
  if v_before.locked then return true; end if;

  update public.staff
     set failed_pin_attempts = failed_pin_attempts + 1,
         locked = failed_pin_attempts + 1 >= 5
   where id = p_staff_id
  returning * into v_after;

  if v_after.locked then
    insert into public.audit_log (local_id, actor_user_id, actor_staff_id, action, entity, entity_id, before, after, reason)
    values (v_after.local_id, v_after.auth_user_id, v_after.id, 'lock_staff', 'staff', v_after.id,
            jsonb_build_object('locked', false, 'failed_pin_attempts', v_before.failed_pin_attempts),
            jsonb_build_object('locked', true, 'failed_pin_attempts', v_after.failed_pin_attempts),
            'pin_failed_5_times');
  end if;
  return v_after.locked;
end;
$$;

create function public.staff_pin_succeeded(p_staff_id uuid) returns void
language sql security definer set search_path = ''
as $$
  update public.staff set failed_pin_attempts = 0 where id = p_staff_id and not locked;
$$;

create function public.staff_pin_changed(p_staff_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_after public.staff;
begin
  update public.staff set pin_must_change = false, failed_pin_attempts = 0
   where id = p_staff_id and not locked
  returning * into v_after;
  if not found then perform private.fail('forbidden'); end if;

  insert into public.audit_log (local_id, actor_user_id, actor_staff_id, action, entity, entity_id, reason)
  values (v_after.local_id, v_after.auth_user_id, v_after.id, 'change_pin', 'staff', v_after.id, null);
end;
$$;

revoke all on function public.staff_pin_failed(uuid), public.staff_pin_succeeded(uuid), public.staff_pin_changed(uuid)
  from public, anon, authenticated;
grant execute on function public.staff_pin_failed(uuid), public.staff_pin_succeeded(uuid), public.staff_pin_changed(uuid)
  to service_role;
