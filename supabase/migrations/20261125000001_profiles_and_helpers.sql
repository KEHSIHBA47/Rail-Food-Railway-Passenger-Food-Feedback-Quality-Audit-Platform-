-- =====================================================================
-- RailFood migration 1: extensions, profiles table, helper functions
-- Run this FIRST in the Supabase SQL Editor.
-- =====================================================================

-- pgcrypto gives us gen_random_bytes() and digest() (SHA-256 hashing).
-- On Supabase it lives in the "extensions" schema.
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- profiles: one row per Supabase Auth user (passengers and admins)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  email       text not null,
  phone       text,
  role        text not null default 'passenger'
              check (role in ('passenger', 'admin')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint profiles_phone_length check (phone is null or char_length(phone) <= 20),
  constraint profiles_name_length check (char_length(full_name) <= 120)
);

create index if not exists profiles_role_idx on public.profiles (role);
create unique index if not exists profiles_email_lower_idx on public.profiles (lower(email));

-- ---------------------------------------------------------------------
-- Generic updated_at trigger function (reused by several tables)
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- is_admin(): true when the logged-in user has role = 'admin'.
-- SECURITY DEFINER so it can read profiles without recursive RLS checks.
-- ---------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- current_actor(): who is performing the action?
--   * website users  -> auth.uid()
--   * Edge Functions -> the verified admin id they put in 'railfood.actor_id'
-- ---------------------------------------------------------------------
create or replace function public.current_actor()
returns uuid
language sql
stable
as $$
  select coalesce(auth.uid(), nullif(current_setting('railfood.actor_id', true), '')::uuid);
$$;

grant execute on function public.current_actor() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- Automatically create a profile when someone registers.
-- The role is ALWAYS 'passenger' here: the public registration form
-- can never create an administrator.
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, phone, role)
  values (
    new.id,
    coalesce(left(new.raw_user_meta_data ->> 'full_name', 120), ''),
    new.email,
    nullif(left(new.raw_user_meta_data ->> 'phone', 20), ''),
    'passenger'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Prevent users from promoting themselves to admin.
-- Only the database owner (SQL Editor), the service role, or an existing
-- admin can change a role.
-- ---------------------------------------------------------------------
-- NOTE: intentionally NOT security definer, so current_user is the real caller
-- ('authenticated' for website users, 'postgres' in the SQL Editor).
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    if current_user not in ('postgres', 'supabase_admin', 'service_role')
       and not public.is_admin() then
      raise exception 'You are not allowed to change user roles';
    end if;
  end if;
  -- Email is managed by Supabase Auth, not editable from the profile page.
  if new.email is distinct from old.email
     and current_user not in ('postgres', 'supabase_admin', 'service_role') then
    new.email := old.email;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_role on public.profiles;
create trigger profiles_protect_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

-- ---------------------------------------------------------------------
-- Backfill: create profiles for any users that existed BEFORE this
-- script was run (for example, users added in the dashboard earlier).
-- ---------------------------------------------------------------------
insert into public.profiles (id, full_name, email, role)
select u.id,
       coalesce(left(u.raw_user_meta_data ->> 'full_name', 120), ''),
       u.email,
       'passenger'
from auth.users u
where u.email is not null
  and not exists (select 1 from public.profiles p where p.id = u.id)
on conflict do nothing;
