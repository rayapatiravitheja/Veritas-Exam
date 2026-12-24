-- Veritas Exam: Supabase Storage Buckets & RLS Policies
-- Mirrors backend/storage.rules for id-photos (5MB) and snapshots (2MB).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('id-photos', 'id-photos', false, 5242880, array['image/jpeg', 'image/png']),
  ('snapshots', 'snapshots', false, 2097152, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;

-- id-photos: path format {examId}/{studentUid}/{fileName}
create policy "id_photos_student_upload" on storage.objects
  for insert with check (
    bucket_id = 'id-photos'
    and public.is_student()
    and (storage.foldername(name))[2] = auth.uid()::text
  );

create policy "id_photos_read_rbac" on storage.objects
  for select using (
    bucket_id = 'id-photos'
    and (
      public.is_admin()
      or (public.is_student() and (storage.foldername(name))[2] = auth.uid()::text)
      or (public.is_teacher() and exists (
        select 1 from public.exams e
        where e.id::text = (storage.foldername(name))[1]
          and e.teacher_uid = auth.uid()
      ))
    )
  );

create policy "id_photos_admin_delete" on storage.objects
  for delete using (bucket_id = 'id-photos' and public.is_admin());

-- snapshots: path format {examId}/{attemptId}/{fileName} where attemptId = {examId}_{studentUid}
create policy "snapshots_student_upload" on storage.objects
  for insert with check (
    bucket_id = 'snapshots'
    and public.is_student()
    and (storage.foldername(name))[2] = ((storage.foldername(name))[1] || '_' || auth.uid()::text)
  );

create policy "snapshots_read_rbac" on storage.objects
  for select using (
    bucket_id = 'snapshots'
    and (
      public.is_admin()
      or (public.is_student() and (storage.foldername(name))[2] = ((storage.foldername(name))[1] || '_' || auth.uid()::text))
      or (public.is_teacher() and exists (
        select 1 from public.exams e
        where e.id::text = (storage.foldername(name))[1]
          and e.teacher_uid = auth.uid()
      ))
    )
  );

create policy "snapshots_admin_delete" on storage.objects
  for delete using (bucket_id = 'snapshots' and public.is_admin());
