-- =====================================================================
-- RailFood: OPTIONAL full reset (DELETES ALL RailFood DATA!)
-- Use only if you want to start completely fresh. Afterwards run
-- all_in_one_setup.sql and seed.sql again.
-- Users in Authentication are NOT deleted (their profiles are re-created
-- by all_in_one_setup.sql; set the admin role again - Step 6).
-- Images already uploaded stay in Storage; you can empty the bucket in
-- Dashboard -> Storage -> complaint-images if you like.
-- =====================================================================
drop trigger if exists on_auth_user_created on auth.users;
drop policy if exists "complaint images: admin read" on storage.objects;

drop table if exists public.email_notifications cascade;
drop table if exists public.audit_logs cascade;
drop table if exists public.quality_audits cascade;
drop table if exists public.complaint_notes cascade;
drop table if exists public.complaint_status_history cascade;
drop table if exists public.complaint_images cascade;
drop table if exists public.complaints cascade;
drop table if exists public.food_packages cascade;
drop table if exists public.submission_attempts cascade;
drop table if exists public.profiles cascade;
drop sequence if exists public.complaint_reference_seq;

drop function if exists public.admin_set_vendor(text, text);
drop function if exists public.admin_remove_vendor(uuid);
drop function if exists public.vendor_package_complaint_counts();
drop function if exists public.protect_package_active_flag();
drop function if exists public.my_vendor_name();
drop function if exists public.service_resolve_complaint(uuid, uuid, text, text);
drop function if exists public.admin_resolve_complaint(uuid, text, text);
drop function if exists public.admin_add_complaint_note(uuid, text);
drop function if exists public.admin_update_complaint(uuid, text, text, text, text, text);
drop function if exists public.track_complaint(text, text, text);
drop function if exists public.get_package_by_token(text);
drop function if exists public.protect_package_token();
drop function if exists public.set_package_creator();
drop function if exists public.set_audit_auditor();
drop function if exists public.log_entity_change();
drop function if exists public.prevent_complaint_delete();
drop function if exists public.complaints_log_status();
drop function if exists public.complaints_before_update();
drop function if exists public.complaints_before_insert();
drop function if exists public.write_audit_log(text, text, uuid, jsonb);
drop function if exists public.protect_profile_role();
drop function if exists public.handle_new_user();
drop function if exists public.current_actor();
drop function if exists public.is_admin();
drop function if exists public.set_updated_at();
