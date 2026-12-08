-- VELORA — Supabase schema (Phase: online accounts & sync)
-- Run this in the Supabase SQL Editor once, after creating the project.
-- Mirrors the local data model in lib/store.ts so the app can migrate cleanly.
-- Every table is protected by Row Level Security: users only ever see their own rows.

-- ============ Profiles (one row per user, created at sign-up) ============
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  account_type text not null default 'regular' check (account_type in ('regular', 'organization')),
  org_name text,
  created_at timestamptz not null default now()
);

-- ============ Projects ============
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  description text default '',
  color text default '#a1a1aa',
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============ Tasks ============
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  title text not null,
  notes text default '',
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  due_date date,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============ Goals & milestones ============
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  description text default '',
  target_date date,
  created_at timestamptz not null default now()
);

create table if not exists public.milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid not null references public.goals (id) on delete cascade,
  title text not null,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============ Habits & check-ins ============
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  frequency text not null default 'daily' check (frequency in ('daily', 'weekdays', 'custom')),
  created_at timestamptz not null default now()
);

create table if not exists public.check_ins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  habit_id uuid not null references public.habits (id) on delete cascade,
  date date not null,
  done boolean not null default true,
  unique (habit_id, date)
);

-- ============ Focus sessions ============
create table if not exists public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete set null,
  minutes int not null,
  completed boolean not null default true,
  started_at timestamptz not null default now()
);

-- ============ Row Level Security ============
alter table public.profiles       enable row level security;
alter table public.projects       enable row level security;
alter table public.tasks          enable row level security;
alter table public.goals          enable row level security;
alter table public.milestones     enable row level security;
alter table public.habits         enable row level security;
alter table public.check_ins      enable row level security;
alter table public.focus_sessions enable row level security;

-- One policy per table: full access to your own rows only.
create policy "own rows" on public.profiles       for all using (auth.uid() = id)        with check (auth.uid() = id);
create policy "own rows" on public.projects       for all using (auth.uid() = user_id)   with check (auth.uid() = user_id);
create policy "own rows" on public.tasks          for all using (auth.uid() = user_id)   with check (auth.uid() = user_id);
create policy "own rows" on public.goals          for all using (auth.uid() = user_id)   with check (auth.uid() = user_id);
create policy "own rows" on public.milestones     for all using (auth.uid() = user_id)   with check (auth.uid() = user_id);
create policy "own rows" on public.habits         for all using (auth.uid() = user_id)   with check (auth.uid() = user_id);
create policy "own rows" on public.check_ins      for all using (auth.uid() = user_id)   with check (auth.uid() = user_id);
create policy "own rows" on public.focus_sessions for all using (auth.uid() = user_id)   with check (auth.uid() = user_id);

-- ============ Auto-create a profile row when a user signs up ============
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, name, account_type, org_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.raw_user_meta_data ->> 'account_type', 'regular'),
    new.raw_user_meta_data ->> 'org_name'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============ Notes (added with the Notes module) ============
-- Self-contained: safe to run on a project where the schema above is
-- already applied — it only adds the notes table, its RLS, and its policy.
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text default '',
  body text default '',
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.notes enable row level security;

create policy "own rows" on public.notes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Notes:
-- * Sign-in / sign-up / sessions: handled by Supabase Auth (email + password).
-- * 2-Step Verification: Supabase Auth has built-in MFA (authenticator app / TOTP) —
--   enable it in the app once accounts run on Supabase.
-- * Demo mode stays local in the app (no account, sample data) — no tables needed for it.
