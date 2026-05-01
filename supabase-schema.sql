create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  weight numeric,
  height numeric,
  quadriceps numeric,
  hip numeric,
  waist numeric,
  chest numeric,
  arms numeric,
  neck numeric,
  role text not null default 'user',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  days jsonb not null default '[]'::jsonb,
  tracking_duration_months integer not null default 3,
  tracking_start_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tracking_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  routine_id uuid not null references public.routines(id) on delete cascade,
  routine_name text not null,
  duration_months integer not null default 3,
  start_date date not null default current_date,
  completed_dates jsonb not null default '[]'::jsonb,
  workout_logs jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

create or replace function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
after insert on auth.users
for each row execute function public.handle_new_user_profile();

insert into public.profiles (id, email, full_name)
select id, coalesce(email, ''), coalesce(raw_user_meta_data->>'full_name', '')
from auth.users
on conflict (id) do nothing;

alter table public.profiles enable row level security;
alter table public.routines enable row level security;
alter table public.tracking_plans enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
on public.profiles for select
to authenticated
using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
on public.profiles for insert
to authenticated
with check (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
on public.profiles for update
to authenticated
using (auth.uid() = id or public.is_admin())
with check (auth.uid() = id or public.is_admin());

drop policy if exists "routines_select_own" on public.routines;
create policy "routines_select_own"
on public.routines for select
to authenticated
using (auth.uid() = user_id or public.is_admin());

drop policy if exists "routines_insert_own" on public.routines;
create policy "routines_insert_own"
on public.routines for insert
to authenticated
with check (auth.uid() = user_id or public.is_admin());

drop policy if exists "routines_update_own" on public.routines;
create policy "routines_update_own"
on public.routines for update
to authenticated
using (auth.uid() = user_id or public.is_admin())
with check (auth.uid() = user_id or public.is_admin());

drop policy if exists "routines_delete_own" on public.routines;
create policy "routines_delete_own"
on public.routines for delete
to authenticated
using (auth.uid() = user_id or public.is_admin());

drop policy if exists "tracking_plans_select_own" on public.tracking_plans;
create policy "tracking_plans_select_own"
on public.tracking_plans for select
to authenticated
using (auth.uid() = user_id or public.is_admin());

drop policy if exists "tracking_plans_insert_own" on public.tracking_plans;
create policy "tracking_plans_insert_own"
on public.tracking_plans for insert
to authenticated
with check (auth.uid() = user_id or public.is_admin());

drop policy if exists "tracking_plans_update_own" on public.tracking_plans;
create policy "tracking_plans_update_own"
on public.tracking_plans for update
to authenticated
using (auth.uid() = user_id or public.is_admin())
with check (auth.uid() = user_id or public.is_admin());

drop policy if exists "tracking_plans_delete_own" on public.tracking_plans;
create policy "tracking_plans_delete_own"
on public.tracking_plans for delete
to authenticated
using (auth.uid() = user_id or public.is_admin());
