-- TripSplit Initial Schema, Indexes, Realtime Publication & RLS Policies
-- Supports authenticated trip members and public 1-click Demo Trip visitors.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  origin text not null,
  destination text not null,
  start_date date not null,
  end_date date not null,
  base_currency text not null default 'INR',
  join_code text not null unique,
  status text not null default 'active' check (status in ('active', 'closed')),
  is_demo boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint trips_date_order check (end_date >= start_date)
);

create table if not exists public.trip_members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  display_name text not null,
  role text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  is_active boolean not null default true,
  constraint trip_members_attendance_window check (left_at is null or left_at >= joined_at)
);

create unique index if not exists trip_members_unique_user_per_trip
  on public.trip_members (trip_id, user_id)
  where user_id is not null;

create index if not exists trip_members_trip_id_idx
  on public.trip_members (trip_id);

create table if not exists public.route_stops (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  order_index integer not null check (order_index >= 0),
  location_name text not null,
  arrival_time timestamptz,
  departure_time timestamptz,
  stay_duration_mins integer check (stay_duration_mins is null or stay_duration_mins >= 0),
  travel_mode_to_next text not null default 'car'
    check (travel_mode_to_next in ('car', 'bus', 'train', 'flight', 'bike', 'walking', 'none')),
  notes text,
  constraint route_stops_trip_order_unique unique (trip_id, order_index) deferrable initially deferred
);

create index if not exists route_stops_trip_id_order_idx
  on public.route_stops (trip_id, order_index);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  title text not null,
  amount_paise bigint not null check (amount_paise > 0),
  category text not null
    check (category in ('stay', 'food', 'transport', 'activities', 'shopping', 'other')),
  expense_date timestamptz not null,
  is_fixed_upfront boolean not null default false,
  paid_by_member_id uuid not null references public.trip_members(id) on delete restrict,
  split_type text not null default 'equal' check (split_type in ('equal', 'exact')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists expenses_trip_id_date_idx
  on public.expenses (trip_id, expense_date desc);

create table if not exists public.expense_splits (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references public.expenses(id) on delete cascade,
  member_id uuid not null references public.trip_members(id) on delete cascade,
  owed_amount_paise bigint not null check (owed_amount_paise >= 0),
  constraint expense_splits_unique_member unique (expense_id, member_id)
);

create index if not exists expense_splits_expense_id_idx
  on public.expense_splits (expense_id);

create index if not exists expense_splits_member_id_idx
  on public.expense_splits (member_id);

-- ---------------------------------------------------------------------------
-- 2. Security-Definer RLS Helper Functions (avoid recursive policy lookups)
-- ---------------------------------------------------------------------------

create or replace function public.is_trip_member(target_trip_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.trip_members tm
    where tm.trip_id = target_trip_id
      and tm.user_id = auth.uid()
  )
  or exists (
    select 1
    from public.trips t
    where t.id = target_trip_id
      and t.created_by = auth.uid()
  );
$$;

create or replace function public.is_trip_admin(target_trip_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.trip_members tm
    where tm.trip_id = target_trip_id
      and tm.user_id = auth.uid()
      and tm.role = 'admin'
  )
  or exists (
    select 1
    from public.trips t
    where t.id = target_trip_id
      and t.created_by = auth.uid()
  );
$$;

create or replace function public.is_demo_trip(target_trip_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.trips t
    where t.id = target_trip_id
      and t.is_demo = true
  );
$$;

create or replace function public.can_access_expense(target_expense_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.expenses e
    where e.id = target_expense_id
      and (
        public.is_demo_trip(e.trip_id)
        or public.is_trip_member(e.trip_id)
      )
  );
$$;

-- Safe RPC for joining a trip via shareable join_code
create or replace function public.join_trip_by_code(
  p_join_code text,
  p_display_name text,
  p_joined_at timestamptz default now()
)
returns public.trip_members
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trip public.trips;
  v_member public.trip_members;
  v_uid uuid := auth.uid();
begin
  select *
  into v_trip
  from public.trips
  where upper(join_code) = upper(trim(p_join_code))
  limit 1;

  if v_trip.id is null then
    raise exception 'Trip not found for join code %', p_join_code;
  end if;

  if not v_trip.is_demo and v_uid is null then
    raise exception 'Authentication required to join non-demo trips';
  end if;

  if v_uid is not null then
    select *
    into v_member
    from public.trip_members
    where trip_id = v_trip.id
      and user_id = v_uid
    limit 1;

    if v_member.id is not null then
      return v_member;
    end if;
  end if;

  insert into public.trip_members (
    trip_id,
    user_id,
    display_name,
    role,
    joined_at,
    left_at,
    is_active
  )
  values (
    v_trip.id,
    v_uid,
    trim(p_display_name),
    'member',
    coalesce(p_joined_at, now()),
    null,
    true
  )
  returning * into v_member;

  return v_member;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Row-Level Security (RLS)
-- ---------------------------------------------------------------------------

alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.route_stops enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_splits enable row level security;

-- TRIPS policies
drop policy if exists "trips_select_member_or_demo" on public.trips;
create policy "trips_select_member_or_demo"
  on public.trips for select
  using (
    is_demo = true
    or auth.uid() = created_by
    or public.is_trip_member(id)
  );

drop policy if exists "trips_insert_authenticated" on public.trips;
create policy "trips_insert_authenticated"
  on public.trips for insert
  with check (
    auth.uid() is not null
    and is_demo = false
    and (created_by is null or created_by = auth.uid())
  );

drop policy if exists "trips_update_admin_or_demo" on public.trips;
create policy "trips_update_admin_or_demo"
  on public.trips for update
  using (is_demo = true or public.is_trip_admin(id))
  with check (is_demo = true or public.is_trip_admin(id));

drop policy if exists "trips_delete_admin" on public.trips;
create policy "trips_delete_admin"
  on public.trips for delete
  using (is_demo = false and public.is_trip_admin(id));

-- TRIP MEMBERS policies
drop policy if exists "trip_members_select_member_or_demo" on public.trip_members;
create policy "trip_members_select_member_or_demo"
  on public.trip_members for select
  using (public.is_demo_trip(trip_id) or public.is_trip_member(trip_id));

drop policy if exists "trip_members_insert_admin_self_or_demo" on public.trip_members;
create policy "trip_members_insert_admin_self_or_demo"
  on public.trip_members for insert
  with check (
    public.is_demo_trip(trip_id)
    or public.is_trip_admin(trip_id)
    or (auth.uid() is not null and user_id = auth.uid() and role = 'member')
  );

drop policy if exists "trip_members_update_admin_or_demo" on public.trip_members;
create policy "trip_members_update_admin_or_demo"
  on public.trip_members for update
  using (public.is_demo_trip(trip_id) or public.is_trip_admin(trip_id))
  with check (public.is_demo_trip(trip_id) or public.is_trip_admin(trip_id));

drop policy if exists "trip_members_delete_admin_or_demo" on public.trip_members;
create policy "trip_members_delete_admin_or_demo"
  on public.trip_members for delete
  using (public.is_demo_trip(trip_id) or public.is_trip_admin(trip_id));

-- ROUTE STOPS policies
drop policy if exists "route_stops_select_member_or_demo" on public.route_stops;
create policy "route_stops_select_member_or_demo"
  on public.route_stops for select
  using (public.is_demo_trip(trip_id) or public.is_trip_member(trip_id));

drop policy if exists "route_stops_insert_member_or_demo" on public.route_stops;
create policy "route_stops_insert_member_or_demo"
  on public.route_stops for insert
  with check (public.is_demo_trip(trip_id) or public.is_trip_member(trip_id));

drop policy if exists "route_stops_update_member_or_demo" on public.route_stops;
create policy "route_stops_update_member_or_demo"
  on public.route_stops for update
  using (public.is_demo_trip(trip_id) or public.is_trip_member(trip_id))
  with check (public.is_demo_trip(trip_id) or public.is_trip_member(trip_id));

drop policy if exists "route_stops_delete_member_or_demo" on public.route_stops;
create policy "route_stops_delete_member_or_demo"
  on public.route_stops for delete
  using (public.is_demo_trip(trip_id) or public.is_trip_member(trip_id));

-- EXPENSES policies
drop policy if exists "expenses_select_member_or_demo" on public.expenses;
create policy "expenses_select_member_or_demo"
  on public.expenses for select
  using (public.is_demo_trip(trip_id) or public.is_trip_member(trip_id));

drop policy if exists "expenses_insert_member_or_demo" on public.expenses;
create policy "expenses_insert_member_or_demo"
  on public.expenses for insert
  with check (public.is_demo_trip(trip_id) or public.is_trip_member(trip_id));

drop policy if exists "expenses_update_member_or_demo" on public.expenses;
create policy "expenses_update_member_or_demo"
  on public.expenses for update
  using (public.is_demo_trip(trip_id) or public.is_trip_member(trip_id))
  with check (public.is_demo_trip(trip_id) or public.is_trip_member(trip_id));

drop policy if exists "expenses_delete_member_or_demo" on public.expenses;
create policy "expenses_delete_member_or_demo"
  on public.expenses for delete
  using (public.is_demo_trip(trip_id) or public.is_trip_member(trip_id));

-- EXPENSE SPLITS policies
drop policy if exists "expense_splits_select_member_or_demo" on public.expense_splits;
create policy "expense_splits_select_member_or_demo"
  on public.expense_splits for select
  using (public.can_access_expense(expense_id));

drop policy if exists "expense_splits_insert_member_or_demo" on public.expense_splits;
create policy "expense_splits_insert_member_or_demo"
  on public.expense_splits for insert
  with check (public.can_access_expense(expense_id));

drop policy if exists "expense_splits_update_member_or_demo" on public.expense_splits;
create policy "expense_splits_update_member_or_demo"
  on public.expense_splits for update
  using (public.can_access_expense(expense_id))
  with check (public.can_access_expense(expense_id));

drop policy if exists "expense_splits_delete_member_or_demo" on public.expense_splits;
create policy "expense_splits_delete_member_or_demo"
  on public.expense_splits for delete
  using (public.can_access_expense(expense_id));

-- ---------------------------------------------------------------------------
-- 4. Realtime Publication
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.trips;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.trip_members;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.route_stops;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.expenses;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.expense_splits;
    exception when duplicate_object then null;
    end;
  end if;
end $$;
