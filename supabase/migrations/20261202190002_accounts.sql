create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table public.locals (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id),
  name text not null,
  slug text not null unique,
  staff_code text not null unique check (staff_code ~ '^[A-Z0-9]{6}$'),
  timezone text not null default 'America/La_Paz',
  order_mode text not null default 'directo' check (order_mode in ('directo', 'aprobacion')),
  assignment_mode text not null default 'automatica' check (assignment_mode in ('automatica', 'zonas')),
  day_close_time time not null default time '04:00',
  ready_timeout_min integer not null default 5 check (ready_timeout_min between 1 and 60),
  qr_payment_image_path text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index locals_org_idx on public.locals (org_id);

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key in ('entrada', 'principal', 'banquete')),
  name text not null,
  monthly_price_cents bigint not null check (monthly_price_cents >= 0),
  annual_price_cents bigint not null check (annual_price_cents >= 0),
  active boolean not null
);

create table public.features (
  key text primary key,
  name text not null
);

create table public.plan_features (
  plan_id uuid not null references public.plans (id),
  feature_key text not null references public.features (key),
  primary key (plan_id, feature_key)
);
create index plan_features_feature_idx on public.plan_features (feature_key);

create table public.modules (
  key text primary key,
  name text not null,
  price_cents bigint not null check (price_cents >= 0)
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  payer_type text not null check (payer_type in ('org', 'local')),
  payer_id uuid not null,
  plan_id uuid not null references public.plans (id),
  period text not null check (period in ('mensual', 'anual')),
  status text not null check (status in ('trial', 'active', 'grace', 'paused', 'canceled')),
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  grace_ends_at timestamptz,
  cancel_at_period_end boolean not null default false,
  pending_plan_id uuid references public.plans (id),
  founder_discount_pct numeric(5, 2) check (founder_discount_pct between 0 and 100),
  founder_ends_at timestamptz,
  created_at timestamptz not null default now(),
  unique (payer_type, payer_id)
);
create index subscriptions_plan_idx on public.subscriptions (plan_id);
create index subscriptions_pending_plan_idx on public.subscriptions (pending_plan_id);

create table public.subscription_payments (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions (id),
  amount_cents bigint not null check (amount_cents >= 0),
  method text not null check (method in ('qr', 'transferencia')),
  reference text,
  period_start date not null,
  period_end date not null,
  registered_by uuid not null,
  created_at timestamptz not null default now(),
  check (period_start <= period_end)
);
create index subscription_payments_subscription_idx on public.subscription_payments (subscription_id);

create table public.nfc_tag_orders (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locals (id),
  qty integer not null check (qty > 0),
  unit_price_cents bigint not null check (unit_price_cents >= 0),
  status text not null check (status in ('pendiente', 'pagado', 'entregado')),
  created_at timestamptz not null default now()
);
create index nfc_tag_orders_local_idx on public.nfc_tag_orders (local_id);

create table public.terms_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  version text not null,
  accepted_at timestamptz not null default now(),
  unique (user_id, version)
);

create table public.sirvo_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.organizations enable row level security;
alter table public.locals enable row level security;
alter table public.plans enable row level security;
alter table public.features enable row level security;
alter table public.plan_features enable row level security;
alter table public.modules enable row level security;
alter table public.subscriptions enable row level security;
alter table public.subscription_payments enable row level security;
alter table public.nfc_tag_orders enable row level security;
alter table public.terms_acceptances enable row level security;
alter table public.sirvo_admins enable row level security;
