-- SCRUM-14: aceptación versionada de términos por el dueño (D23). Una fila por (user, version).
create function public.accept_terms(p_version text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := (select auth.uid());
begin
  if v_user is null then perform private.fail('not_authenticated'); end if;
  if p_version is null or length(btrim(p_version)) not between 1 and 40 then
    perform private.fail('invalid_state');
  end if;
  if not exists (
    select 1 from public.staff s join public.staff_roles r on r.staff_id = s.id and r.role = 'dueno'
    where s.auth_user_id = v_user and s.active and s.login_kind = 'email'
  ) then perform private.fail('forbidden'); end if;
  -- Idempotente: doble clic o reintento no duplican ni fallan.
  insert into public.terms_acceptances(user_id, version) values (v_user, btrim(p_version))
  on conflict (user_id, version) do nothing;
end $$;
revoke all on function public.accept_terms(text) from public, anon;
grant execute on function public.accept_terms(text) to authenticated;
