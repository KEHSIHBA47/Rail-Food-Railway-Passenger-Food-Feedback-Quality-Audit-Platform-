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
