-- Private, per-account image storage. Paths start with auth.uid(); the client only receives signed-in access to its own files.
begin;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values (
  'arima-user-media',
  'arima-user-media',
  false,
  8388608,
  array['image/png','image/jpeg','image/webp','image/gif']::text[]
)
on conflict (id) do update set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists arima_user_media_select_own on storage.objects;
create policy arima_user_media_select_own
on storage.objects for select to authenticated
using (bucket_id = 'arima-user-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists arima_user_media_insert_own on storage.objects;
create policy arima_user_media_insert_own
on storage.objects for insert to authenticated
with check (bucket_id = 'arima-user-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists arima_user_media_update_own on storage.objects;
create policy arima_user_media_update_own
on storage.objects for update to authenticated
using (bucket_id = 'arima-user-media' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'arima-user-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists arima_user_media_delete_own on storage.objects;
create policy arima_user_media_delete_own
on storage.objects for delete to authenticated
using (bucket_id = 'arima-user-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;