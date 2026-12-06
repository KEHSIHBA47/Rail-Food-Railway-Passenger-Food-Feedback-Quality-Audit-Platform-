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
