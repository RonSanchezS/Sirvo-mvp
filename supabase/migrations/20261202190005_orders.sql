create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locals (id),
  session_id uuid not null,
  device_uid uuid not null,
  dish_id uuid not null,
  portion_id uuid not null,
  removed_ingredient_ids uuid[] not null default '{}',
  extra_ids uuid[] not null default '{}',
  qty integer not null check (qty between 1 and 20),
  unit_price_cents bigint not null check (unit_price_cents >= 0),
  notes text check (char_length(notes) <= 120),
  allergens text[] not null default '{}',
  allergy_note text check (char_length(allergy_note) <= 120),
  reserved_until timestamptz not null,
  created_at timestamptz not null default now(),
  foreign key (local_id, session_id) references public.table_sessions (local_id, id),
  foreign key (local_id, dish_id, portion_id) references public.dish_portions (local_id, dish_id, id)
);
create index cart_items_local_session_idx on public.cart_items (local_id, session_id);
create index cart_items_local_portion_idx on public.cart_items (local_id, dish_id, portion_id);
create index cart_items_device_idx on public.cart_items (device_uid);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locals (id),
  session_id uuid not null,
  device_uid uuid,
  staff_id uuid,
  source text not null check (source in ('qr', 'nfc', 'mesero')),
  status text not null check (status in ('pending_confirmation', 'sent')),
  idempotency_key uuid not null unique,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  confirmed_by uuid,
  unique (local_id, session_id, id),
  foreign key (local_id, session_id) references public.table_sessions (local_id, id),
  foreign key (local_id, staff_id) references public.staff (local_id, id),
  foreign key (local_id, confirmed_by) references public.staff (local_id, id)
);
create index orders_local_staff_idx on public.orders (local_id, staff_id);
create index orders_local_confirmed_by_idx on public.orders (local_id, confirmed_by);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locals (id),
  session_id uuid not null,
  order_id uuid not null,
  dish_id uuid not null,
  dish_name text not null,
  portion_name text not null,
  removed_ingredients text[] not null,
  extras jsonb not null check (jsonb_typeof(extras) = 'array'),
  unit_price_cents bigint not null check (unit_price_cents >= 0),
  qty integer not null default 1 check (qty = 1),
  notes text,
  allergens text[] not null,
  allergy_note text,
  state text not null check (state in ('nuevo', 'preparando', 'listo', 'entregado', 'anulado', 'rechazado')),
  created_at timestamptz not null default now(),
  preparing_at timestamptz,
  ready_at timestamptz,
  delivered_at timestamptz,
  voided_at timestamptz,
  rejected_at timestamptz,
  void_reason text,
  voided_by uuid,
  ready_overdue boolean not null default false,
  last_reminded_at timestamptz,
  previous_state text check (previous_state in ('nuevo', 'preparando', 'listo', 'entregado', 'anulado', 'rechazado')),
  unique (local_id, session_id, id),
  foreign key (local_id, session_id, order_id) references public.orders (local_id, session_id, id),
  foreign key (local_id, dish_id) references public.dishes (local_id, id),
  foreign key (local_id, voided_by) references public.staff (local_id, id)
);
create index order_items_local_order_idx on public.order_items (local_id, session_id, order_id);
create index order_items_local_dish_idx on public.order_items (local_id, dish_id);
create index order_items_local_voided_by_idx on public.order_items (local_id, voided_by);

alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
