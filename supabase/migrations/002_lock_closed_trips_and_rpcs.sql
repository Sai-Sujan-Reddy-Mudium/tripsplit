-- Migration 002:
-- 1. Enable REPLICA IDENTITY FULL on child tables so Realtime DELETE events carry trip_id.
-- 2. Enforce closed-trip locks in RLS via public.is_trip_open(trip_id).
-- 3. Add SECURITY DEFINER RPCs for non-member invite previews and atomic expense+split creation.

-- ---------------------------------------------------------------------------
-- 1. Realtime REPLICA IDENTITY FULL for DELETE payload delivery
-- ---------------------------------------------------------------------------

alter table public.trip_members replica identity full;
alter table public.route_stops replica identity full;
alter table public.expenses replica identity full;
alter table public.expense_splits replica identity full;

-- ---------------------------------------------------------------------------
-- 2. Closed-trip guard helpers
-- ---------------------------------------------------------------------------

create or replace function public.is_trip_open(target_trip_id uuid)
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
      and t.status = 'active'
  );
$$;

create or replace function public.can_mutate_expense(target_expense_id uuid)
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
      and public.is_trip_open(e.trip_id)
      and (
        public.is_demo_trip(e.trip_id)
        or public.is_trip_member(e.trip_id)
      )
  );
$$;

-- ---------------------------------------------------------------------------
-- 3. Safe Invite Preview & Atomic Expense Creation RPCs
-- ---------------------------------------------------------------------------

create or replace function public.get_trip_preview_by_join_code(p_join_code text)
returns table (
  id uuid,
  name text,
  origin text,
  destination text,
  start_date date,
  end_date date,
  base_currency text,
  join_code text,
  status text,
  is_demo boolean,
  created_by uuid,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    t.id,
    t.name,
    t.origin,
    t.destination,
    t.start_date,
    t.end_date,
    t.base_currency,
    t.join_code,
    t.status,
    t.is_demo,
    null::uuid as created_by,
    t.created_at
  from public.trips t
  where upper(t.join_code) = upper(trim(p_join_code))
  limit 1;
$$;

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

  if v_trip.status = 'closed' then
    raise exception 'Trip % is closed and no longer accepting new members', v_trip.name;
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

create or replace function public.create_expense_with_splits(
  p_id uuid,
  p_trip_id uuid,
  p_title text,
  p_amount_paise bigint,
  p_category text,
  p_expense_date timestamptz,
  p_is_fixed_upfront boolean,
  p_paid_by_member_id uuid,
  p_split_type text,
  p_splits jsonb
)
returns public.expenses
language plpgsql
security definer
set search_path = public
as $$
declare
  v_expense public.expenses;
  v_split_sum bigint;
  v_split_count integer;
begin
  if not (public.is_demo_trip(p_trip_id) or public.is_trip_member(p_trip_id)) then
    raise exception 'Not authorized to add expenses to this trip';
  end if;

  if not public.is_trip_open(p_trip_id) then
    raise exception 'Trip is closed and locked against edits';
  end if;

  select coalesce(sum((item->>'owed_amount_paise')::bigint), 0), count(*)
  into v_split_sum, v_split_count
  from jsonb_array_elements(p_splits) as item;

  if v_split_count = 0 or v_split_sum <> p_amount_paise then
    raise exception 'Expense splits sum (%) must equal expense amount (%)', v_split_sum, p_amount_paise;
  end if;

  insert into public.expenses (
    id,
    trip_id,
    title,
    amount_paise,
    category,
    expense_date,
    is_fixed_upfront,
    paid_by_member_id,
    split_type,
    created_by
  )
  values (
    p_id,
    p_trip_id,
    trim(p_title),
    p_amount_paise,
    p_category,
    p_expense_date,
    p_is_fixed_upfront,
    p_paid_by_member_id,
    p_split_type,
    auth.uid()
  )
  returning * into v_expense;

  insert into public.expense_splits (
    id,
    expense_id,
    member_id,
    owed_amount_paise
  )
  select
    coalesce((item->>'id')::uuid, gen_random_uuid()),
    v_expense.id,
    (item->>'member_id')::uuid,
    (item->>'owed_amount_paise')::bigint
  from jsonb_array_elements(p_splits) as item;

  return v_expense;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Tighten Write RLS Policies to Enforce Closed-Trip Lock
-- ---------------------------------------------------------------------------

-- TRIP MEMBERS write policies
drop policy if exists "trip_members_insert_admin_self_or_demo" on public.trip_members;
create policy "trip_members_insert_admin_self_or_demo"
  on public.trip_members for insert
  with check (
    public.is_trip_open(trip_id)
    and (
      public.is_demo_trip(trip_id)
      or public.is_trip_admin(trip_id)
      or (auth.uid() is not null and user_id = auth.uid() and role = 'member')
    )
  );

drop policy if exists "trip_members_update_admin_or_demo" on public.trip_members;
create policy "trip_members_update_admin_or_demo"
  on public.trip_members for update
  using (
    public.is_trip_open(trip_id)
    and (public.is_demo_trip(trip_id) or public.is_trip_admin(trip_id))
  )
  with check (
    public.is_trip_open(trip_id)
    and (public.is_demo_trip(trip_id) or public.is_trip_admin(trip_id))
  );

drop policy if exists "trip_members_delete_admin_or_demo" on public.trip_members;
create policy "trip_members_delete_admin_or_demo"
  on public.trip_members for delete
  using (
    public.is_trip_open(trip_id)
    and (public.is_demo_trip(trip_id) or public.is_trip_admin(trip_id))
  );

-- ROUTE STOPS write policies
drop policy if exists "route_stops_insert_member_or_demo" on public.route_stops;
create policy "route_stops_insert_member_or_demo"
  on public.route_stops for insert
  with check (
    public.is_trip_open(trip_id)
    and (public.is_demo_trip(trip_id) or public.is_trip_member(trip_id))
  );

drop policy if exists "route_stops_update_member_or_demo" on public.route_stops;
create policy "route_stops_update_member_or_demo"
  on public.route_stops for update
  using (
    public.is_trip_open(trip_id)
    and (public.is_demo_trip(trip_id) or public.is_trip_member(trip_id))
  )
  with check (
    public.is_trip_open(trip_id)
    and (public.is_demo_trip(trip_id) or public.is_trip_member(trip_id))
  );

drop policy if exists "route_stops_delete_member_or_demo" on public.route_stops;
create policy "route_stops_delete_member_or_demo"
  on public.route_stops for delete
  using (
    public.is_trip_open(trip_id)
    and (public.is_demo_trip(trip_id) or public.is_trip_member(trip_id))
  );

-- EXPENSES write policies
drop policy if exists "expenses_insert_member_or_demo" on public.expenses;
create policy "expenses_insert_member_or_demo"
  on public.expenses for insert
  with check (
    public.is_trip_open(trip_id)
    and (public.is_demo_trip(trip_id) or public.is_trip_member(trip_id))
  );

drop policy if exists "expenses_update_member_or_demo" on public.expenses;
create policy "expenses_update_member_or_demo"
  on public.expenses for update
  using (
    public.is_trip_open(trip_id)
    and (public.is_demo_trip(trip_id) or public.is_trip_member(trip_id))
  )
  with check (
    public.is_trip_open(trip_id)
    and (public.is_demo_trip(trip_id) or public.is_trip_member(trip_id))
  );

drop policy if exists "expenses_delete_member_or_demo" on public.expenses;
create policy "expenses_delete_member_or_demo"
  on public.expenses for delete
  using (
    public.is_trip_open(trip_id)
    and (public.is_demo_trip(trip_id) or public.is_trip_member(trip_id))
  );

-- EXPENSE SPLITS write policies
drop policy if exists "expense_splits_insert_member_or_demo" on public.expense_splits;
create policy "expense_splits_insert_member_or_demo"
  on public.expense_splits for insert
  with check (public.can_mutate_expense(expense_id));

drop policy if exists "expense_splits_update_member_or_demo" on public.expense_splits;
create policy "expense_splits_update_member_or_demo"
  on public.expense_splits for update
  using (public.can_mutate_expense(expense_id))
  with check (public.can_mutate_expense(expense_id));

drop policy if exists "expense_splits_delete_member_or_demo" on public.expense_splits;
create policy "expense_splits_delete_member_or_demo"
  on public.expense_splits for delete
  using (public.can_mutate_expense(expense_id));
