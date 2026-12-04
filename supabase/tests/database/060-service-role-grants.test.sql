begin;
select plan(8);
select ok(has_table_privilege('service_role', 'public.sirvo_admins', 'select'), 'service_role reads sirvo_admins');
select ok(has_table_privilege('service_role', 'public.staff', 'select'), 'service_role reads staff');
select ok(has_table_privilege('service_role', 'public.staff_roles', 'select'), 'service_role reads staff_roles');
select ok(has_table_privilege('service_role', 'public.locals', 'select'), 'service_role reads locals');
select ok(has_table_privilege('service_role', 'public.organizations', 'select'), 'service_role reads organizations');
select ok(has_table_privilege('service_role', 'public.plans', 'select'), 'service_role reads plans');
select ok(has_table_privilege('service_role', 'public.subscriptions', 'select'), 'service_role reads subscriptions');
select ok(has_column_privilege('service_role', 'public.staff', 'must_change_password', 'update'),
  'service_role clears must_change_password');
select * from finish();
rollback;
