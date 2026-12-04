-- El servidor usa la clave secreta (service_role) para estas lecturas y escrituras.
-- Los proyectos alojados no siempre otorgan permisos por defecto a service_role, así que se declaran explícitamente.
grant select on public.sirvo_admins, public.staff, public.staff_roles, public.locals,
  public.organizations, public.plans, public.subscriptions to service_role;
grant update (must_change_password) on public.staff to service_role;
