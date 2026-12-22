-- Track Daily — Supabase Schema & Row Level Security
-- Paste and run this entire script once in your Supabase SQL Editor.

create extension if not exists "pgcrypto";

-- 1. Profiles (extends auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  why_note text not null default '',
  theme text not null default 'system' check (theme in ('system', 'light', 'dark')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- 2. Categories
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  color text not null default '#2B5CD9',
  sort_order int not null default 0,
  is_archived boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_categories_user_id on public.categories (user_id);

alter table public.categories enable row level security;

create policy "Users can manage own categories"
  on public.categories for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Study Logs
create table if not exists public.study_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete restrict,
  topic text not null,
  minutes int check (minutes is null or minutes > 0),
  notes text,
  log_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_study_logs_user_date on public.study_logs (user_id, log_date desc);
create index if not exists idx_study_logs_category on public.study_logs (category_id);

alter table public.study_logs enable row level security;

create policy "Users can manage own study logs"
  on public.study_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. Updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_study_logs_updated_at on public.study_logs;
create trigger trg_study_logs_updated_at
  before update on public.study_logs
  for each row execute function public.set_updated_at();

-- 5. Auto-create profile & seed default 7 categories on new user sign-up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, why_note, theme)
  values (new.id, '', '', 'system')
  on conflict (id) do nothing;

  insert into public.categories (user_id, name, color, sort_order) values
    (new.id, 'DSA', '#2B5CD9', 0),
    (new.id, 'Core Subjects', '#059669', 1),
    (new.id, 'Development', '#0284C7', 2),
    (new.id, 'System Design', '#7C3AED', 3),
    (new.id, 'Cloud', '#0F766E', 4),
    (new.id, 'AI', '#B45309', 5),
    (new.id, 'Interview Prep', '#BE123C', 6);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
