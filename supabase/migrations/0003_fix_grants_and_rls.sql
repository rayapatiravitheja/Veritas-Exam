-- Fix 1: Grant SELECT on public tables to authenticated users (RLS still enforces row-level access)
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to authenticated;

-- Fix 2: Break infinite recursion between exams_select_rbac and assignments_select_rbac
drop policy if exists "assignments_select_rbac" on public.assignments;
create policy "assignments_select_rbac" on public.assignments
  for select using (
    public.is_admin()
    or (public.is_student() and student_uid = auth.uid())
    or (public.is_teacher() and assigned_by = auth.uid())
  );
