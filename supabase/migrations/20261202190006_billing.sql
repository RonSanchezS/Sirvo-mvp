create table public.payments (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locals (id),
  session_id uuid not null,
  kind text not null check (kind in ('payment', 'refund')),
  method text not null check (method in ('efectivo', 'qr')),
  amount_cents bigint not null check (amount_cents > 0),
  reference text,
  order_item_id uuid,
  reason text,
  staff_id uuid not null,
  idempotency_key uuid not null unique,
  created_at timestamptz not null default now(),
  foreign key (local_id, session_id) references public.table_sessions (local_id, id),
  foreign key (local_id, session_id, order_item_id) references public.order_items (local_id, session_id, id),
  foreign key (local_id, staff_id) references public.staff (local_id, id),
  check (kind <> 'refund' or (order_item_id is not null and coalesce(btrim(reason), '') <> ''))
);
create unique index payments_local_reference_idx on public.payments (local_id, reference)
  where reference is not null and kind = 'payment';
create index payments_local_session_item_idx on public.payments (local_id, session_id, order_item_id);
create index payments_local_staff_idx on public.payments (local_id, staff_id);

create table public.fiscal_data (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locals (id),
  session_id uuid not null unique,
  nit_ci text not null,
  razon_social text not null,
  phone text,
  phone_consent boolean not null default false,
  consent_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (local_id, session_id) references public.table_sessions (local_id, id),
  check (phone is null or phone_consent)
);
create index fiscal_data_local_idx on public.fiscal_data (local_id);

alter table public.payments enable row level security;
alter table public.fiscal_data enable row level security;
