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
