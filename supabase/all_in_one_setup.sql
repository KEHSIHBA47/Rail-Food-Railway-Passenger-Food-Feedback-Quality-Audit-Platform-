-- =====================================================================
-- This file is generated from the files in supabase/migrations/ in order.
-- You can paste THIS ONE FILE into the Supabase SQL Editor instead of
-- running the migration files one by one. (Running both is also safe:
-- every statement is written to be re-runnable.)
-- =====================================================================


-- >>>>> supabase/migrations/20261125000001_profiles_and_helpers.sql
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


-- >>>>> supabase/migrations/20261125000002_core_tables.sql
-- =====================================================================
-- RailFood migration 2: core tables, constraints and indexes
-- =====================================================================

-- ---------------------------------------------------------------------
-- food_packages: authorized food packages that carry a QR code
-- ---------------------------------------------------------------------
create table if not exists public.food_packages (
  id                  uuid primary key default gen_random_uuid(),
  -- Random, URL-safe, unguessable token printed inside the QR code.
  package_token       text not null unique default
                      replace(replace(rtrim(encode(extensions.gen_random_bytes(18), 'base64'), '='), '+', '-'), '/', '_'),
  product_name        text not null check (char_length(product_name) between 2 and 120),
  vendor_name         text not null check (char_length(vendor_name) between 2 and 120),
  station_name        text check (station_name is null or char_length(station_name) <= 120),
  train_number        text check (train_number is null or char_length(train_number) <= 20),
  batch_number        text not null check (char_length(batch_number) between 1 and 60),
  manufacturing_date  date,
  expiry_date         date,
  is_active           boolean not null default true,
  created_by          uuid references public.profiles (id) on delete set null,
  created_at          timestamptz not null default now(),
  constraint food_packages_token_length check (char_length(package_token) between 12 and 64),
  constraint food_packages_dates check (
    expiry_date is null or manufacturing_date is null or expiry_date >= manufacturing_date
  )
);

create index if not exists food_packages_vendor_idx on public.food_packages (vendor_name);
create index if not exists food_packages_station_idx on public.food_packages (station_name);
create index if not exists food_packages_active_idx on public.food_packages (is_active);

-- ---------------------------------------------------------------------
-- complaints
-- complaint_reference is generated by a database sequence (see migration 3)
-- ---------------------------------------------------------------------
create sequence if not exists public.complaint_reference_seq start 1;

create table if not exists public.complaints (
  id                   uuid primary key default gen_random_uuid(),
  complaint_reference  text not null unique,
  user_id              uuid references public.profiles (id) on delete set null,
  food_package_id      uuid not null references public.food_packages (id) on delete restrict,
  passenger_name       text not null check (char_length(passenger_name) between 2 and 100),
  passenger_email      text not null check (passenger_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  passenger_phone      text check (passenger_phone is null or char_length(passenger_phone) <= 20),
  category             text not null check (category in (
                         'poor_quality', 'contamination', 'unhygienic_packaging',
                         'foreign_object', 'spoiled_expired', 'taste_smell',
                         'incorrect_item', 'other')),
  description          text not null check (char_length(description) between 10 and 2000),
  rating               smallint not null check (rating between 1 and 5),
  priority             text not null default 'medium'
                       check (priority in ('low', 'medium', 'high', 'critical')),
  status               text not null default 'submitted'
                       check (status in ('submitted', 'under_review', 'assigned',
                         'investigation_in_progress', 'resolved', 'rejected', 'closed')),
  assigned_to          text check (assigned_to is null or char_length(assigned_to) <= 100),
  train_number         text check (train_number is null or char_length(train_number) <= 20),
  station_name         text check (station_name is null or char_length(station_name) <= 120),
  resolution_summary   text check (resolution_summary is null or char_length(resolution_summary) <= 2000),
  corrective_action    text check (corrective_action is null or char_length(corrective_action) <= 2000),
  tracking_token_hash  text not null,
  resolved_at          timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create index if not exists complaints_status_idx on public.complaints (status);
create index if not exists complaints_category_idx on public.complaints (category);
create index if not exists complaints_priority_idx on public.complaints (priority);
create index if not exists complaints_created_at_idx on public.complaints (created_at desc);
create index if not exists complaints_package_idx on public.complaints (food_package_id);
create index if not exists complaints_user_idx on public.complaints (user_id);
create index if not exists complaints_email_idx on public.complaints (lower(passenger_email));

-- ---------------------------------------------------------------------
-- complaint_images: only metadata + storage path (no binary data here)
-- ---------------------------------------------------------------------
create table if not exists public.complaint_images (
  id            uuid primary key default gen_random_uuid(),
  complaint_id  uuid not null references public.complaints (id) on delete cascade,
  storage_path  text not null unique,
  file_name     text not null check (char_length(file_name) <= 255),
  content_type  text not null check (content_type in ('image/jpeg', 'image/png', 'image/webp')),
  file_size     integer check (file_size is null or file_size <= 5242880),
  uploaded_by   uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now()
);

create index if not exists complaint_images_complaint_idx on public.complaint_images (complaint_id);

-- ---------------------------------------------------------------------
-- complaint_status_history: every status change (filled by a trigger)
-- remarks here are PUBLIC updates that passengers can see when tracking.
-- ---------------------------------------------------------------------
create table if not exists public.complaint_status_history (
  id               uuid primary key default gen_random_uuid(),
  complaint_id     uuid not null references public.complaints (id) on delete cascade,
  previous_status  text,
  new_status       text not null,
  remarks          text check (remarks is null or char_length(remarks) <= 2000),
  changed_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now()
);

create index if not exists status_history_complaint_idx
  on public.complaint_status_history (complaint_id, created_at);

-- ---------------------------------------------------------------------
-- complaint_notes: INTERNAL investigation remarks (admins only, never public)
-- ---------------------------------------------------------------------
create table if not exists public.complaint_notes (
  id            uuid primary key default gen_random_uuid(),
  complaint_id  uuid not null references public.complaints (id) on delete cascade,
  note          text not null check (char_length(note) between 1 and 2000),
  created_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now()
);

create index if not exists complaint_notes_complaint_idx on public.complaint_notes (complaint_id, created_at);

-- ---------------------------------------------------------------------
-- quality_audits
-- ---------------------------------------------------------------------
create table if not exists public.quality_audits (
  id                 uuid primary key default gen_random_uuid(),
  vendor_name        text not null check (char_length(vendor_name) between 2 and 120),
  station_name       text check (station_name is null or char_length(station_name) <= 120),
  product_name       text check (product_name is null or char_length(product_name) <= 120),
  audit_date         date not null default current_date,
  hygiene_score      smallint not null check (hygiene_score between 0 and 10),
  packaging_score    smallint not null check (packaging_score between 0 and 10),
  quality_score      smallint not null check (quality_score between 0 and 10),
  remarks            text check (remarks is null or char_length(remarks) <= 2000),
  corrective_action  text check (corrective_action is null or char_length(corrective_action) <= 2000),
  audit_status       text not null default 'scheduled'
                     check (audit_status in ('scheduled', 'completed',
                       'corrective_action_required', 'corrective_action_completed')),
  auditor_id         uuid references public.profiles (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists quality_audits_vendor_idx on public.quality_audits (vendor_name);
create index if not exists quality_audits_date_idx on public.quality_audits (audit_date desc);

-- ---------------------------------------------------------------------
-- audit_logs: record of important administrative actions
-- ---------------------------------------------------------------------
create table if not exists public.audit_logs (
  id           uuid primary key default gen_random_uuid(),
  actor_id     uuid references public.profiles (id) on delete set null,
  action       text not null,
  entity_type  text not null,
  entity_id    uuid,
  details      jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);

create index if not exists audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);
create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);

-- ---------------------------------------------------------------------
-- email_notifications: log of every email attempt
-- ---------------------------------------------------------------------
create table if not exists public.email_notifications (
  id                 uuid primary key default gen_random_uuid(),
  complaint_id       uuid not null references public.complaints (id) on delete cascade,
  notification_type  text not null default 'complaint_resolved'
                     check (notification_type in ('complaint_resolved')),
  recipient_email    text not null,
  status             text not null default 'pending'
                     check (status in ('pending', 'sent', 'failed')),
  provider_response  text,
  error_message      text,
  sent_at            timestamptz,
  created_at         timestamptz not null default now()
);

create index if not exists email_notifications_complaint_idx
  on public.email_notifications (complaint_id, created_at desc);

-- Duplicate-send prevention: at most ONE pending-or-sent notification of a
-- given type per complaint. Failed attempts do not block a retry.
create unique index if not exists email_notifications_one_active_idx
  on public.email_notifications (complaint_id, notification_type)
  where status in ('pending', 'sent');

-- ---------------------------------------------------------------------
-- submission_attempts: used by the Edge Function for rate limiting
-- (stores only a SHA-256 hash of the IP address, never the raw IP)
-- ---------------------------------------------------------------------
create table if not exists public.submission_attempts (
  id          bigint generated always as identity primary key,
  ip_hash     text not null,
  kind        text not null default 'complaint',
  created_at  timestamptz not null default now()
);

create index if not exists submission_attempts_lookup_idx
  on public.submission_attempts (ip_hash, kind, created_at desc);


-- >>>>> supabase/migrations/20261125000003_functions_and_triggers.sql
-- =====================================================================
-- RailFood migration 3: database functions and triggers
-- =====================================================================

-- ---------------------------------------------------------------------
-- Helper: write an audit log row
-- ---------------------------------------------------------------------
create or replace function public.write_audit_log(
  p_action text, p_entity_type text, p_entity_id uuid, p_details jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (public.current_actor(), p_action, p_entity_type, p_entity_id, coalesce(p_details, '{}'::jsonb));
$$;

revoke all on function public.write_audit_log(text, text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.write_audit_log(text, text, uuid, jsonb) to service_role;

-- ---------------------------------------------------------------------
-- Complaints: generate reference number + default priority on insert.
-- The reference comes from a SEQUENCE, which is safe even when many
-- passengers submit at the same moment. Format: RF-2026-000001
-- ---------------------------------------------------------------------
create or replace function public.complaints_before_insert()
returns trigger
language plpgsql
as $$
begin
  new.complaint_reference := 'RF-' || to_char(now(), 'YYYY') || '-'
    || lpad(nextval('public.complaint_reference_seq')::text, 6, '0');

  -- Safety-related categories are automatically high priority.
  if new.category in ('contamination', 'foreign_object', 'spoiled_expired') then
    new.priority := case when new.rating = 1 then 'critical' else 'high' end;
  elsif new.category = 'unhygienic_packaging' or new.rating <= 2 then
    new.priority := 'medium';
  else
    new.priority := 'low';
  end if;

  new.status := 'submitted';
  new.resolved_at := null;
  new.resolution_summary := null;
  new.corrective_action := null;
  new.assigned_to := null;
  return new;
end;
$$;

drop trigger if exists complaints_before_insert on public.complaints;
create trigger complaints_before_insert
  before insert on public.complaints
  for each row execute function public.complaints_before_insert();

-- ---------------------------------------------------------------------
-- Complaints: updated_at + resolved_at maintenance
-- ---------------------------------------------------------------------
create or replace function public.complaints_before_update()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  -- Reference, package and passenger details can never be changed.
  new.complaint_reference := old.complaint_reference;
  new.food_package_id := old.food_package_id;
  new.passenger_email := old.passenger_email;
  new.tracking_token_hash := old.tracking_token_hash;
  new.created_at := old.created_at;

  if new.status = 'resolved' and old.status is distinct from 'resolved' then
    new.resolved_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists complaints_before_update on public.complaints;
create trigger complaints_before_update
  before update on public.complaints
  for each row execute function public.complaints_before_update();

-- ---------------------------------------------------------------------
-- Complaints: EVERY status change is written to complaint_status_history.
-- Remarks are passed in a transaction-local setting by the admin functions.
-- ---------------------------------------------------------------------
create or replace function public.complaints_log_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_remarks text := nullif(current_setting('railfood.status_remarks', true), '');
begin
  if tg_op = 'INSERT' then
    insert into public.complaint_status_history (complaint_id, previous_status, new_status, remarks, changed_by)
    values (new.id, null, new.status, 'Complaint received from passenger.', new.user_id);
  elsif new.status is distinct from old.status then
    insert into public.complaint_status_history (complaint_id, previous_status, new_status, remarks, changed_by)
    values (new.id, old.status, new.status, v_remarks, public.current_actor());
  end if;
  return new;
end;
$$;

drop trigger if exists complaints_log_status_insert on public.complaints;
create trigger complaints_log_status_insert
  after insert on public.complaints
  for each row execute function public.complaints_log_status();

drop trigger if exists complaints_log_status_update on public.complaints;
create trigger complaints_log_status_update
  after update of status on public.complaints
  for each row execute function public.complaints_log_status();

-- ---------------------------------------------------------------------
-- Complaints are NEVER deleted (not even by admins). Close them instead.
-- ---------------------------------------------------------------------
create or replace function public.prevent_complaint_delete()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Complaints cannot be deleted. Change the status to "closed" or "rejected" instead.';
end;
$$;

drop trigger if exists complaints_no_delete on public.complaints;
create trigger complaints_no_delete
  before delete on public.complaints
  for each row execute function public.prevent_complaint_delete();

-- ---------------------------------------------------------------------
-- updated_at for quality_audits
-- ---------------------------------------------------------------------
drop trigger if exists quality_audits_set_updated_at on public.quality_audits;
create trigger quality_audits_set_updated_at
  before update on public.quality_audits
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Automatic audit logs for packages and quality audits
-- ---------------------------------------------------------------------
create or replace function public.log_entity_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_entity text := tg_argv[0];
  v_details jsonb;
begin
  if tg_op = 'INSERT' then
    v_details := to_jsonb(new) - 'package_token';
    perform public.write_audit_log(v_entity || '.created', v_entity, new.id, v_details);
  else
    v_details := jsonb_build_object('before', to_jsonb(old) - 'package_token', 'after', to_jsonb(new) - 'package_token');
    perform public.write_audit_log(v_entity || '.updated', v_entity, new.id, v_details);
  end if;
  return new;
end;
$$;

drop trigger if exists food_packages_audit on public.food_packages;
create trigger food_packages_audit
  after insert or update on public.food_packages
  for each row execute function public.log_entity_change('food_package');

drop trigger if exists quality_audits_audit on public.quality_audits;
create trigger quality_audits_audit
  after insert or update on public.quality_audits
  for each row execute function public.log_entity_change('quality_audit');

-- Default created_by / auditor_id to the logged-in admin
-- (two small functions, because each table has a different column name)
create or replace function public.set_package_creator()
returns trigger
language plpgsql
as $$
begin
  if new.created_by is null then
    new.created_by := auth.uid();
  end if;
  return new;
end;
$$;

create or replace function public.set_audit_auditor()
returns trigger
language plpgsql
as $$
begin
  if new.auditor_id is null then
    new.auditor_id := auth.uid();
  end if;
  return new;
end;
$$;

drop trigger if exists food_packages_creator on public.food_packages;
create trigger food_packages_creator
  before insert on public.food_packages
  for each row execute function public.set_package_creator();

drop trigger if exists quality_audits_creator on public.quality_audits;
create trigger quality_audits_creator
  before insert on public.quality_audits
  for each row execute function public.set_audit_auditor();

-- Package tokens cannot be edited after creation (printed QR codes depend on them).
create or replace function public.protect_package_token()
returns trigger
language plpgsql
as $$
begin
  new.package_token := old.package_token;
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  return new;
end;
$$;

drop trigger if exists food_packages_protect_token on public.food_packages;
create trigger food_packages_protect_token
  before update on public.food_packages
  for each row execute function public.protect_package_token();

-- =====================================================================
-- PUBLIC RPC FUNCTIONS (callable without login, return only safe data)
-- =====================================================================

-- Look up a package from the QR token. Returns no row if the token is unknown.
create or replace function public.get_package_by_token(p_token text)
returns table (
  id uuid,
  product_name text,
  vendor_name text,
  station_name text,
  train_number text,
  batch_number text,
  manufacturing_date date,
  expiry_date date,
  is_active boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select fp.id, fp.product_name, fp.vendor_name, fp.station_name, fp.train_number,
         fp.batch_number, fp.manufacturing_date, fp.expiry_date, fp.is_active
  from public.food_packages fp
  where p_token is not null
    and char_length(p_token) between 12 and 64
    and fp.package_token = p_token
  limit 1;
$$;

revoke all on function public.get_package_by_token(text) from public;
grant execute on function public.get_package_by_token(text) to anon, authenticated, service_role;

-- Track a complaint. Requires the complaint reference AND either the secret
-- tracking token or the passenger email used at submission.
-- Never returns internal notes or other passengers' data.
create or replace function public.track_complaint(
  p_reference text,
  p_token text default null,
  p_email text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  c public.complaints%rowtype;
  v_product text;
  v_history jsonb;
begin
  if p_reference is null or (coalesce(p_token, '') = '' and coalesce(p_email, '') = '') then
    return null;
  end if;

  select * into c
  from public.complaints
  where complaint_reference = upper(trim(p_reference))
  limit 1;

  if not found then
    return null;
  end if;

  if coalesce(p_token, '') <> '' then
    if c.tracking_token_hash <> encode(extensions.digest(trim(p_token), 'sha256'), 'hex') then
      return null;
    end if;
  elsif lower(trim(p_email)) <> lower(c.passenger_email) then
    return null;
  end if;

  select product_name into v_product from public.food_packages where id = c.food_package_id;

  select coalesce(jsonb_agg(jsonb_build_object(
           'status', h.new_status,
           'previous_status', h.previous_status,
           'remarks', h.remarks,
           'created_at', h.created_at
         ) order by h.created_at), '[]'::jsonb)
    into v_history
  from public.complaint_status_history h
  where h.complaint_id = c.id;

  return jsonb_build_object(
    'complaint_reference', c.complaint_reference,
    'category', c.category,
    'status', c.status,
    'food_product', v_product,
    'created_at', c.created_at,
    'updated_at', c.updated_at,
    'resolved_at', c.resolved_at,
    'resolution_summary', case when c.status in ('resolved', 'closed', 'rejected') then c.resolution_summary end,
    'corrective_action', case when c.status in ('resolved', 'closed') then c.corrective_action end,
    'history', v_history
  );
end;
$$;

revoke all on function public.track_complaint(text, text, text) from public;
grant execute on function public.track_complaint(text, text, text) to anon, authenticated, service_role;

-- =====================================================================
-- ADMIN RPC FUNCTIONS (check is_admin() inside; safe to expose)
-- =====================================================================

-- Update status / priority / assignment / corrective action.
-- Resolving is NOT allowed here: use the resolve-complaint Edge Function,
-- which also sends the email notification.
create or replace function public.admin_update_complaint(
  p_complaint_id uuid,
  p_status text default null,
  p_priority text default null,
  p_assigned_to text default null,
  p_corrective_action text default null,
  p_remarks text default null
)
returns public.complaints
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.complaints%rowtype;
  v_changes jsonb := '{}'::jsonb;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can update complaints' using errcode = '42501';
  end if;

  select * into c from public.complaints where id = p_complaint_id for update;
  if not found then
    raise exception 'Complaint not found';
  end if;

  if p_status is not null and p_status <> c.status then
    if p_status = 'resolved' then
      raise exception 'Use the "Resolve Complaint" button to resolve a complaint';
    end if;
    if p_status = 'closed' and c.status not in ('resolved', 'rejected') then
      raise exception 'Only resolved or rejected complaints can be closed';
    end if;
    if c.status = 'closed' then
      raise exception 'Closed complaints cannot be reopened';
    end if;
    if p_status = 'rejected' and coalesce(trim(p_remarks), '') = '' then
      raise exception 'Please give a reason when rejecting a complaint';
    end if;
    perform set_config('railfood.status_remarks', coalesce(p_remarks, ''), true);
    v_changes := v_changes || jsonb_build_object('status', jsonb_build_array(c.status, p_status));
    c.status := p_status;
    if p_status = 'rejected' then
      c.resolution_summary := p_remarks;
    end if;
  end if;

  if p_priority is not null and p_priority <> c.priority then
    v_changes := v_changes || jsonb_build_object('priority', jsonb_build_array(c.priority, p_priority));
    c.priority := p_priority;
  end if;

  if p_assigned_to is not null and p_assigned_to is distinct from c.assigned_to then
    v_changes := v_changes || jsonb_build_object('assigned_to', jsonb_build_array(c.assigned_to, nullif(p_assigned_to, '')));
    c.assigned_to := nullif(p_assigned_to, '');
  end if;

  if p_corrective_action is not null and p_corrective_action is distinct from c.corrective_action then
    v_changes := v_changes || jsonb_build_object('corrective_action', true);
    c.corrective_action := nullif(p_corrective_action, '');
  end if;

  if v_changes = '{}'::jsonb then
    return c;
  end if;

  update public.complaints
     set status = c.status,
         priority = c.priority,
         assigned_to = c.assigned_to,
         corrective_action = c.corrective_action,
         resolution_summary = c.resolution_summary
   where id = p_complaint_id
  returning * into c;

  perform public.write_audit_log('complaint.updated', 'complaint', c.id,
    v_changes || jsonb_build_object('reference', c.complaint_reference, 'remarks', p_remarks));

  return c;
end;
$$;

revoke all on function public.admin_update_complaint(uuid, text, text, text, text, text) from public, anon;
grant execute on function public.admin_update_complaint(uuid, text, text, text, text, text) to authenticated;

-- Add an INTERNAL investigation note (never shown to passengers).
create or replace function public.admin_add_complaint_note(p_complaint_id uuid, p_note text)
returns public.complaint_notes
language plpgsql
security definer
set search_path = public
as $$
declare
  n public.complaint_notes%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can add notes' using errcode = '42501';
  end if;
  if coalesce(trim(p_note), '') = '' then
    raise exception 'Note cannot be empty';
  end if;

  insert into public.complaint_notes (complaint_id, note, created_by)
  values (p_complaint_id, trim(p_note), auth.uid())
  returning * into n;

  perform public.write_audit_log('complaint.note_added', 'complaint', p_complaint_id, '{}'::jsonb);
  return n;
end;
$$;

revoke all on function public.admin_add_complaint_note(uuid, text) from public, anon;
grant execute on function public.admin_add_complaint_note(uuid, text) to authenticated;

-- Resolve a complaint atomically (status + history + audit log).
-- Called by the resolve-complaint Edge Function using the admin's own login,
-- so auth.uid() and is_admin() are checked by the database as well.
create or replace function public.admin_resolve_complaint(
  p_complaint_id uuid,
  p_resolution_summary text,
  p_corrective_action text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.complaints%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can resolve complaints' using errcode = '42501';
  end if;

  if char_length(coalesce(trim(p_resolution_summary), '')) < 10 then
    raise exception 'Resolution summary must be at least 10 characters';
  end if;

  select * into c from public.complaints where id = p_complaint_id for update;
  if not found then
    raise exception 'Complaint not found';
  end if;

  if c.status in ('resolved', 'closed') then
    -- Already resolved: do nothing (prevents double resolution).
    return jsonb_build_object('already_resolved', true, 'complaint_id', c.id,
      'complaint_reference', c.complaint_reference, 'status', c.status);
  end if;

  if c.status = 'rejected' then
    raise exception 'A rejected complaint cannot be resolved';
  end if;

  perform set_config('railfood.status_remarks',
    'Complaint resolved by the railway quality team.', true);

  update public.complaints
     set status = 'resolved',
         resolution_summary = trim(p_resolution_summary),
         corrective_action = coalesce(nullif(trim(coalesce(p_corrective_action, '')), ''), corrective_action)
   where id = p_complaint_id
  returning * into c;

  perform public.write_audit_log('complaint.resolved', 'complaint', c.id,
    jsonb_build_object('reference', c.complaint_reference));

  return jsonb_build_object('already_resolved', false, 'complaint_id', c.id,
    'complaint_reference', c.complaint_reference, 'status', c.status, 'resolved_at', c.resolved_at);
end;
$$;

revoke all on function public.admin_resolve_complaint(uuid, text, text) from public, anon;
grant execute on function public.admin_resolve_complaint(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------
-- service_resolve_complaint(): used by the resolve-complaint Edge Function.
-- Only the service role (Edge Functions) may call it. The Edge Function
-- has already verified the admin's login; this function checks the role
-- again and records the admin as the actor.
-- (Works with both legacy and new Supabase API keys.)
-- ---------------------------------------------------------------------
create or replace function public.service_resolve_complaint(
  p_admin_id uuid,
  p_complaint_id uuid,
  p_resolution_summary text,
  p_corrective_action text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.complaints%rowtype;
begin
  if not exists (select 1 from public.profiles where id = p_admin_id and role = 'admin') then
    raise exception 'Only administrators can resolve complaints' using errcode = '42501';
  end if;
  perform set_config('railfood.actor_id', p_admin_id::text, true);

  if char_length(coalesce(trim(p_resolution_summary), '')) < 10 then
    raise exception 'Resolution summary must be at least 10 characters';
  end if;

  select * into c from public.complaints where id = p_complaint_id for update;
  if not found then
    raise exception 'Complaint not found';
  end if;

  if c.status in ('resolved', 'closed') then
    return jsonb_build_object('already_resolved', true, 'complaint_id', c.id,
      'complaint_reference', c.complaint_reference, 'status', c.status);
  end if;
  if c.status = 'rejected' then
    raise exception 'A rejected complaint cannot be resolved';
  end if;

  perform set_config('railfood.status_remarks', 'Complaint resolved by the railway quality team.', true);

  update public.complaints
     set status = 'resolved',
         resolution_summary = trim(p_resolution_summary),
         corrective_action = coalesce(nullif(trim(coalesce(p_corrective_action, '')), ''), corrective_action)
   where id = p_complaint_id
  returning * into c;

  perform public.write_audit_log('complaint.resolved', 'complaint', c.id,
    jsonb_build_object('reference', c.complaint_reference));

  return jsonb_build_object('already_resolved', false, 'complaint_id', c.id,
    'complaint_reference', c.complaint_reference, 'status', c.status, 'resolved_at', c.resolved_at);
end;
$$;

revoke all on function public.service_resolve_complaint(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.service_resolve_complaint(uuid, uuid, text, text) to service_role;


-- >>>>> supabase/migrations/20261125000004_row_level_security.sql
-- =====================================================================
-- RailFood migration 4: Row Level Security (RLS)
-- Guests (anon) get NO direct table access at all. They only use:
--   * get_package_by_token()  (safe package info)
--   * track_complaint()       (requires reference + token/email)
--   * the submit-guest-complaint Edge Function
-- =====================================================================

alter table public.profiles                 enable row level security;
alter table public.food_packages            enable row level security;
alter table public.complaints               enable row level security;
alter table public.complaint_images         enable row level security;
alter table public.complaint_status_history enable row level security;
alter table public.complaint_notes          enable row level security;
alter table public.quality_audits           enable row level security;
alter table public.audit_logs               enable row level security;
alter table public.email_notifications      enable row level security;
alter table public.submission_attempts      enable row level security;

-- Remove any default grants for anonymous visitors on our tables.
revoke all on public.profiles, public.food_packages, public.complaints,
  public.complaint_images, public.complaint_status_history, public.complaint_notes,
  public.quality_audits, public.audit_logs, public.email_notifications,
  public.submission_attempts from anon;

-- ---------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------
drop policy if exists "profiles: read own" on public.profiles;
create policy "profiles: read own" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
-- (role changes are blocked by the protect_profile_role trigger)

-- ---------------------------------------------------------------------
-- food_packages: admins only (public lookup goes through get_package_by_token)
-- ---------------------------------------------------------------------
drop policy if exists "packages: admin read" on public.food_packages;
create policy "packages: admin read" on public.food_packages
  for select to authenticated using (public.is_admin());

drop policy if exists "packages: admin insert" on public.food_packages;
create policy "packages: admin insert" on public.food_packages
  for insert to authenticated with check (public.is_admin());

drop policy if exists "packages: admin update" on public.food_packages;
create policy "packages: admin update" on public.food_packages
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
-- No delete policy: packages are deactivated, not deleted.

-- ---------------------------------------------------------------------
-- complaints
--   * admins: read all (changes only through admin_* functions / Edge Functions)
--   * registered passengers: read their OWN complaints
--   * nobody can insert directly (guests use the Edge Function)
--   * nobody can delete
-- ---------------------------------------------------------------------
drop policy if exists "complaints: admin read" on public.complaints;
create policy "complaints: admin read" on public.complaints
  for select to authenticated using (public.is_admin());

drop policy if exists "complaints: owner read" on public.complaints;
create policy "complaints: owner read" on public.complaints
  for select to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- complaint_images: admins only (passengers never see others' images)
-- ---------------------------------------------------------------------
drop policy if exists "images: admin read" on public.complaint_images;
create policy "images: admin read" on public.complaint_images
  for select to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------
-- complaint_status_history: admins + owner of the complaint
-- ---------------------------------------------------------------------
drop policy if exists "history: admin read" on public.complaint_status_history;
create policy "history: admin read" on public.complaint_status_history
  for select to authenticated using (public.is_admin());

drop policy if exists "history: owner read" on public.complaint_status_history;
create policy "history: owner read" on public.complaint_status_history
  for select to authenticated using (
    exists (select 1 from public.complaints c
            where c.id = complaint_id and c.user_id = auth.uid())
  );

-- ---------------------------------------------------------------------
-- complaint_notes: internal, admins only
-- ---------------------------------------------------------------------
drop policy if exists "notes: admin read" on public.complaint_notes;
create policy "notes: admin read" on public.complaint_notes
  for select to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------
-- quality_audits: admins only
-- ---------------------------------------------------------------------
drop policy if exists "audits: admin read" on public.quality_audits;
create policy "audits: admin read" on public.quality_audits
  for select to authenticated using (public.is_admin());

drop policy if exists "audits: admin insert" on public.quality_audits;
create policy "audits: admin insert" on public.quality_audits
  for insert to authenticated with check (public.is_admin());

drop policy if exists "audits: admin update" on public.quality_audits;
create policy "audits: admin update" on public.quality_audits
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- audit_logs and email_notifications: admins can READ only.
-- Rows are written by triggers, admin functions and Edge Functions.
-- ---------------------------------------------------------------------
drop policy if exists "audit logs: admin read" on public.audit_logs;
create policy "audit logs: admin read" on public.audit_logs
  for select to authenticated using (public.is_admin());

drop policy if exists "emails: admin read" on public.email_notifications;
create policy "emails: admin read" on public.email_notifications
  for select to authenticated using (public.is_admin());

-- submission_attempts: no policies at all = only the service role (Edge Function) can use it.


-- >>>>> supabase/migrations/20261125000005_storage.sql
-- =====================================================================
-- RailFood migration 5: private storage bucket for complaint images
-- =====================================================================

-- Create the PRIVATE bucket (public = false). 5 MB per file, images only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('complaint-images', 'complaint-images', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Only administrators can read (and therefore create signed URLs for) images.
drop policy if exists "complaint images: admin read" on storage.objects;
create policy "complaint images: admin read" on storage.objects
  for select to authenticated
  using (bucket_id = 'complaint-images' and public.is_admin());

-- There are NO insert/update/delete policies for normal users.
-- Passengers upload through short-lived signed upload URLs that are issued by
-- the submit-guest-complaint Edge Function after it validates the package
-- token and every file (type + size). The Edge Function then moves the files
-- into complaints/<complaint-id>/ using the service role.


-- >>>>> supabase/migrations/20261125000006_vendor_portal.sql
-- =====================================================================
-- RailFood migration 7: vendor portal
-- Vendors (food suppliers) can log in, create QR-coded packages ONLY
-- under their own vendor name, and download the QR codes.
-- Vendors NEVER see passenger data (no access to complaints).
-- The vendor role is assigned by an admin, never chosen at registration.
-- =====================================================================

alter table public.profiles add column if not exists vendor_name text;

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('passenger', 'vendor', 'admin'));

alter table public.profiles drop constraint if exists profiles_vendor_name_check;
alter table public.profiles add constraint profiles_vendor_name_check
  check (
    (role = 'vendor' and vendor_name is not null and char_length(vendor_name) between 2 and 120)
    or role <> 'vendor'
  );

-- Users may not change their own role OR vendor name.
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if (new.role is distinct from old.role or new.vendor_name is distinct from old.vendor_name) then
    if current_user not in ('postgres', 'supabase_admin', 'service_role')
       and not public.is_admin() then
      raise exception 'You are not allowed to change user roles';
    end if;
  end if;
  if new.email is distinct from old.email
     and current_user not in ('postgres', 'supabase_admin', 'service_role') then
    new.email := old.email;
  end if;
  return new;
end;
$$;

-- The logged-in vendor's company name (null for everyone else).
create or replace function public.my_vendor_name()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select vendor_name from public.profiles where id = auth.uid() and role = 'vendor';
$$;

revoke all on function public.my_vendor_name() from public;
grant execute on function public.my_vendor_name() to authenticated, service_role;

-- ---------------------------------------------------------------------
-- food_packages policies for vendors
-- ---------------------------------------------------------------------
drop policy if exists "packages: vendor read own" on public.food_packages;
create policy "packages: vendor read own" on public.food_packages
  for select to authenticated
  using (vendor_name = public.my_vendor_name());

drop policy if exists "packages: vendor insert own" on public.food_packages;
create policy "packages: vendor insert own" on public.food_packages
  for insert to authenticated
  with check (vendor_name = public.my_vendor_name());

drop policy if exists "packages: vendor update own" on public.food_packages;
create policy "packages: vendor update own" on public.food_packages
  for update to authenticated
  using (vendor_name = public.my_vendor_name())
  with check (vendor_name = public.my_vendor_name());

-- Vendors may edit details but only admins may activate/deactivate.
create or replace function public.protect_package_active_flag()
returns trigger
language plpgsql
as $$
begin
  if public.my_vendor_name() is not null and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.is_active := true;
    elsif new.is_active is distinct from old.is_active then
      raise exception 'Only railway administrators can activate or deactivate packages';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists food_packages_protect_active on public.food_packages;
create trigger food_packages_protect_active
  before insert or update on public.food_packages
  for each row execute function public.protect_package_active_flag();

-- Complaint COUNTS per package for the vendor dashboard (no passenger data).
create or replace function public.vendor_package_complaint_counts()
returns table (food_package_id uuid, total bigint, open bigint)
language sql
stable
security definer
set search_path = public
as $$
  select c.food_package_id,
         count(*) as total,
         count(*) filter (where c.status in ('submitted', 'under_review', 'assigned', 'investigation_in_progress')) as open
  from public.complaints c
  join public.food_packages p on p.id = c.food_package_id
  where p.vendor_name = public.my_vendor_name()
  group by c.food_package_id;
$$;

revoke all on function public.vendor_package_complaint_counts() from public, anon;
grant execute on function public.vendor_package_complaint_counts() to authenticated;

-- ---------------------------------------------------------------------
-- Admin: make a registered user a vendor / remove vendor access
-- ---------------------------------------------------------------------
create or replace function public.admin_set_vendor(p_email text, p_vendor_name text)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  p public.profiles%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can manage vendors' using errcode = '42501';
  end if;
  if char_length(coalesce(trim(p_vendor_name), '')) < 2 then
    raise exception 'Enter the vendor (company) name';
  end if;

  select * into p from public.profiles where lower(email) = lower(trim(p_email));
  if not found then
    raise exception 'No account with this email. Ask the vendor to register on the website first.';
  end if;
  if p.role = 'admin' then
    raise exception 'This account is an administrator and cannot be made a vendor';
  end if;

  update public.profiles set role = 'vendor', vendor_name = trim(p_vendor_name)
   where id = p.id returning * into p;

  perform public.write_audit_log('vendor.assigned', 'profile', p.id,
    jsonb_build_object('email', p.email, 'vendor_name', p.vendor_name));
  return p;
end;
$$;

create or replace function public.admin_remove_vendor(p_user_id uuid)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  p public.profiles%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can manage vendors' using errcode = '42501';
  end if;
  update public.profiles set role = 'passenger', vendor_name = null
   where id = p_user_id and role = 'vendor' returning * into p;
  if not found then
    raise exception 'Vendor account not found';
  end if;
  perform public.write_audit_log('vendor.removed', 'profile', p.id, jsonb_build_object('email', p.email));
  return p;
end;
$$;

revoke all on function public.admin_set_vendor(text, text) from public, anon;
revoke all on function public.admin_remove_vendor(uuid) from public, anon;
grant execute on function public.admin_set_vendor(text, text) to authenticated;
grant execute on function public.admin_remove_vendor(uuid) to authenticated;


-- >>>>> supabase/migrations/20261125000007_table_grants.sql
-- =====================================================================
-- RailFood migration 7 (LAST): explicit table privileges (GRANTs)
--
-- Newer Supabase projects no longer automatically GRANT access on new
-- tables in the public schema to the API roles. Without these grants you
-- get errors such as: "permission denied for table complaints".
--
-- GRANT = "may this role touch the table at all?"
-- RLS   = "which ROWS may it see/change?" (policies in migration 4)
-- Both are needed. These grants do NOT weaken security: every table still
-- has Row Level Security, so users only see what the policies allow.
-- Safe to run more than once.
-- =====================================================================

grant usage on schema public to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- service_role: used ONLY inside Edge Functions (bypasses RLS)
-- ---------------------------------------------------------------------
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- ---------------------------------------------------------------------
-- authenticated: logged-in passengers and admins (RLS decides the rows)
-- ---------------------------------------------------------------------
grant select, update on public.profiles to authenticated;
grant select, insert, update on public.food_packages to authenticated;
grant select on public.complaints to authenticated;
grant select on public.complaint_images to authenticated;
grant select on public.complaint_status_history to authenticated;
grant select on public.complaint_notes to authenticated;
grant select, insert, update on public.quality_audits to authenticated;
grant select on public.audit_logs to authenticated;
grant select on public.email_notifications to authenticated;
-- submission_attempts: no access (Edge Function only)
revoke all on public.submission_attempts from authenticated;

-- Complaint changes by admins go through these checked functions:
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.get_package_by_token(text) to anon, authenticated;
grant execute on function public.track_complaint(text, text, text) to anon, authenticated;
grant execute on function public.admin_update_complaint(uuid, text, text, text, text, text) to authenticated;
grant execute on function public.admin_add_complaint_note(uuid, text) to authenticated;
grant execute on function public.admin_resolve_complaint(uuid, text, text) to authenticated;
grant execute on function public.my_vendor_name() to authenticated;
grant execute on function public.vendor_package_complaint_counts() to authenticated;
grant execute on function public.admin_set_vendor(text, text) to authenticated;
grant execute on function public.admin_remove_vendor(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- service-only function must stay private even after "grant execute on all functions"
revoke all on function public.service_resolve_complaint(uuid, uuid, text, text) from public, anon, authenticated;
revoke execute on function public.write_audit_log(text, text, uuid, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- anon (guests): NO direct table access. Guests only use the two public
-- functions above and the submit-guest-complaint Edge Function.
-- ---------------------------------------------------------------------
revoke all on all tables in schema public from anon;
