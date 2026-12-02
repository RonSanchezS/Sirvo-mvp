create table public.categories (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locals (id),
  name text not null,
  position integer not null,
  active boolean not null,
  unique (local_id, id)
);

create table public.dishes (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locals (id),
  category_id uuid not null,
  name text not null,
  description text,
  image_path text,
  available boolean not null default true,
  daily_quota integer check (daily_quota > 0),
  position integer not null,
  active boolean not null default true,
  unique (local_id, id),
  foreign key (local_id, category_id) references public.categories (local_id, id)
);
create index dishes_local_category_idx on public.dishes (local_id, category_id);

create table public.dish_portions (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locals (id),
  dish_id uuid not null,
  name text not null,
  price_cents bigint not null check (price_cents >= 0),
  position integer not null,
  unique (local_id, dish_id, id),
  foreign key (local_id, dish_id) references public.dishes (local_id, id)
);

create table public.dish_ingredients (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locals (id),
  dish_id uuid not null,
  name text not null,
  foreign key (local_id, dish_id) references public.dishes (local_id, id)
);
create index dish_ingredients_local_dish_idx on public.dish_ingredients (local_id, dish_id);

create table public.dish_extras (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.locals (id),
  dish_id uuid not null,
  name text not null,
  price_cents bigint not null check (price_cents >= 0),
  foreign key (local_id, dish_id) references public.dishes (local_id, id)
);
create index dish_extras_local_dish_idx on public.dish_extras (local_id, dish_id);

create table public.allergens (
  code text primary key,
  name text not null
);

create table public.dish_allergens (
  local_id uuid not null references public.locals (id),
  dish_id uuid not null,
  allergen_code text not null references public.allergens (code),
  primary key (dish_id, allergen_code),
  foreign key (local_id, dish_id) references public.dishes (local_id, id)
);
create index dish_allergens_local_dish_idx on public.dish_allergens (local_id, dish_id);
create index dish_allergens_allergen_idx on public.dish_allergens (allergen_code);

alter table public.categories enable row level security;
alter table public.dishes enable row level security;
alter table public.dish_portions enable row level security;
alter table public.dish_ingredients enable row level security;
alter table public.dish_extras enable row level security;
alter table public.allergens enable row level security;
alter table public.dish_allergens enable row level security;
