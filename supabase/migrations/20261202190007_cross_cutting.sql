create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locals (id),
  actor_user_id uuid,
  actor_staff_id uuid,
  action text not null,
  entity text not null,
  entity_id uuid,
  before jsonb,
  after jsonb,
  reason text,
  created_at timestamptz not null default now(),
  foreign key (local_id, actor_staff_id) references public.staff (local_id, id)
);
create index audit_log_local_actor_idx on public.audit_log (local_id, actor_staff_id);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locals (id),
  staff_id uuid not null,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  foreign key (local_id, staff_id) references public.staff (local_id, id)
);
create index push_subscriptions_local_staff_idx on public.push_subscriptions (local_id, staff_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locals (id),
  staff_id uuid not null,
  kind text not null check (kind in (
    'mesa_abierta', 'por_confirmar', 'listo', 'llamado', 'retiro_vencido', 'alergeno_rechazado'
  )),
  title text not null,
  body text not null,
  url text not null,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  attempts integer not null default 0 check (attempts >= 0),
  read_at timestamptz,
  foreign key (local_id, staff_id) references public.staff (local_id, id)
);
create index notifications_local_staff_idx on public.notifications (local_id, staff_id);

alter table public.audit_log enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.notifications enable row level security;
