create table public.staff (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locals (id),
  name text not null,
  phone text not null check (phone ~ '^[0-9]{8}$'),
  auth_user_id uuid unique references auth.users (id) on delete set null,
  login_kind text not null check (login_kind in ('pin', 'email')),
  pin_must_change boolean not null default true,
  failed_pin_attempts integer not null default 0 check (failed_pin_attempts >= 0),
  locked boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (local_id, phone),
  unique (local_id, id)
);

create table public.staff_roles (
  local_id uuid not null references public.locals (id),
  staff_id uuid not null,
  role text not null check (role in ('dueno', 'encargado', 'cajero', 'mesero', 'cocina')),
  primary key (staff_id, role),
  foreign key (local_id, staff_id) references public.staff (local_id, id)
);
create index staff_roles_local_staff_idx on public.staff_roles (local_id, staff_id);

create table public.shifts (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locals (id),
  staff_id uuid not null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  handed_over_to uuid,
  unique (local_id, id),
  unique (local_id, staff_id, id),
  foreign key (local_id, staff_id) references public.staff (local_id, id),
  foreign key (local_id, handed_over_to) references public.staff (local_id, id),
  check (ended_at is null or ended_at >= started_at)
);
create unique index shifts_open_staff_idx on public.shifts (staff_id) where ended_at is null;
create index shifts_local_handover_idx on public.shifts (local_id, handed_over_to);

create table public.zones (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locals (id),
  name text not null,
  unique (local_id, id)
);

create table public.zone_assignments (
  local_id uuid not null references public.locals (id),
  zone_id uuid not null,
  staff_id uuid not null,
  shift_id uuid not null,
  primary key (zone_id, shift_id),
  foreign key (local_id, zone_id) references public.zones (local_id, id),
  foreign key (local_id, staff_id, shift_id) references public.shifts (local_id, staff_id, id)
);
create index zone_assignments_local_zone_idx on public.zone_assignments (local_id, zone_id);
create index zone_assignments_local_staff_shift_idx on public.zone_assignments (local_id, staff_id, shift_id);
create index zone_assignments_shift_idx on public.zone_assignments (shift_id);

create table public.tables (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locals (id),
  number integer not null,
  zone_id uuid,
  qr_token text not null unique check (qr_token ~ '^[A-Za-z0-9_-]{22}$'),
  nfc_token text not null unique check (nfc_token ~ '^[A-Za-z0-9_-]{22}$'),
  active boolean not null default true,
  unique (local_id, number),
  unique (local_id, id),
  foreign key (local_id, zone_id) references public.zones (local_id, id)
);
create index tables_local_zone_idx on public.tables (local_id, zone_id);

create table public.table_sessions (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locals (id),
  table_id uuid not null,
  status text not null check (status in ('open', 'closed')),
  opened_at timestamptz not null default now(),
  opened_via text not null check (opened_via in ('qr', 'nfc', 'mesero')),
  first_order_confirmed boolean not null default false,
  assigned_staff_id uuid,
  closed_at timestamptz,
  unique (local_id, id),
  foreign key (local_id, table_id) references public.tables (local_id, id),
  foreign key (local_id, assigned_staff_id) references public.staff (local_id, id),
  check ((status = 'closed') = (closed_at is not null)),
  check (closed_at is null or closed_at >= opened_at)
);
create unique index table_sessions_open_table_idx on public.table_sessions (table_id) where status = 'open';
create index table_sessions_local_table_idx on public.table_sessions (local_id, table_id);
create index table_sessions_local_assigned_staff_idx on public.table_sessions (local_id, assigned_staff_id);

create table public.session_devices (
  local_id uuid not null references public.locals (id),
  session_id uuid not null,
  device_uid uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (session_id, device_uid),
  foreign key (local_id, session_id) references public.table_sessions (local_id, id)
);
create index session_devices_local_session_idx on public.session_devices (local_id, session_id);
create index session_devices_device_idx on public.session_devices (device_uid);

create table public.waiter_calls (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locals (id),
  session_id uuid not null,
  device_uid uuid not null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid,
  foreign key (local_id, session_id) references public.table_sessions (local_id, id),
  foreign key (local_id, resolved_by) references public.staff (local_id, id)
);
create index waiter_calls_local_session_idx on public.waiter_calls (local_id, session_id);
create index waiter_calls_local_resolved_by_idx on public.waiter_calls (local_id, resolved_by);

alter table public.staff enable row level security;
alter table public.staff_roles enable row level security;
alter table public.shifts enable row level security;
alter table public.zones enable row level security;
alter table public.zone_assignments enable row level security;
alter table public.tables enable row level security;
alter table public.table_sessions enable row level security;
alter table public.session_devices enable row level security;
alter table public.waiter_calls enable row level security;
