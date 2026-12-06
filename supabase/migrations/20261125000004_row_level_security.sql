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
