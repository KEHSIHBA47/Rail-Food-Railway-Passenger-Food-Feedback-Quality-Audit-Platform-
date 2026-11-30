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
