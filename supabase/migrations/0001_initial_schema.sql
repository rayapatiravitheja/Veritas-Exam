-- Veritas Exam: Initial Postgres Schema & Row-Level Security (RLS)
-- Replaces Firebase Firestore collections and firestore.rules.

-- 1. Users & Role Audit Logs
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null,
  role text not null default 'student' check (role in ('admin', 'teacher', 'student')),
  status text not null default 'active' check (status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.role_audit_logs (
  id uuid primary key default gen_random_uuid(),
  target_uid uuid not null references public.users(id) on delete cascade,
  actor_uid uuid not null references public.users(id) on delete cascade,
  old_role text not null,
  new_role text not null,
  old_status text not null,
  new_status text not null,
  reason text,
  created_at timestamptz not null default now()
);

-- 2. Exams, Questions, Isolated Answer Keys, Assignments, Accommodations
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  teacher_uid uuid not null references public.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  status text not null default 'draft' check (status in ('draft', 'published', 'closed')),
  duration_minutes integer not null check (duration_minutes >= 1 and duration_minutes <= 600),
  opens_at timestamptz not null,
  closes_at timestamptz not null,
  question_count integer not null default 0,
  total_points numeric not null default 0,
  proctoring_config jsonb not null default '{"enableCamera":false,"enableMic":false,"requireFullscreen":true,"retentionDays":30}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  type text not null check (type in ('mcq', 'written')),
  prompt text not null,
  options jsonb not null default '[]'::jsonb,
  points numeric not null check (points > 0),
  order_index integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.answer_keys (
  question_id uuid primary key references public.questions(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  correct_option_id text,
  rubric text,
  updated_at timestamptz not null default now()
);

create table if not exists public.assignments (
  exam_id uuid not null references public.exams(id) on delete cascade,
  student_uid uuid not null references public.users(id) on delete cascade,
  assigned_by uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (exam_id, student_uid)
);

create table if not exists public.accommodations (
  id text primary key,
  exam_id uuid not null references public.exams(id) on delete cascade,
  student_uid uuid not null references public.users(id) on delete cascade,
  extra_minutes integer not null default 0 check (extra_minutes >= 0 and extra_minutes <= 300),
  waive_fullscreen boolean not null default false,
  waive_camera boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (exam_id, student_uid)
);

-- 3. Attempts, Identity Verifications, Proctoring Events, Logs
create table if not exists public.attempts (
  id text primary key,
  exam_id uuid not null references public.exams(id) on delete cascade,
  student_uid uuid not null references public.users(id) on delete cascade,
  teacher_uid uuid not null references public.users(id) on delete cascade,
  status text not null default 'in_progress' check (status in ('in_progress', 'submitted', 'expired', 'terminated')),
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  submitted_at timestamptz,
  answers jsonb not null default '{}'::jsonb,
  mcq_score numeric,
  written_score numeric,
  total_score numeric,
  published boolean not null default false,
  proctoring_consent_at timestamptz,
  warning_message text,
  termination_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (exam_id, student_uid)
);

create table if not exists public.identity_verifications (
  id text primary key,
  exam_id uuid not null references public.exams(id) on delete cascade,
  student_uid uuid not null references public.users(id) on delete cascade,
  teacher_uid uuid not null references public.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  selfie_path text not null,
  id_path text not null,
  review_note text,
  reviewed_by uuid references public.users(id),
  reviewed_at timestamptz,
  expires_at timestamptz not null,
  purged_at timestamptz,
  created_at timestamptz not null default now(),
  unique (exam_id, student_uid)
);

create table if not exists public.proctoring_events (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  attempt_id text not null references public.attempts(id) on delete cascade,
  student_uid uuid not null references public.users(id) on delete cascade,
  teacher_uid uuid not null references public.users(id) on delete cascade,
  type text not null,
  severity text not null default 'low' check (severity in ('low', 'medium', 'high')),
  message text not null,
  snapshot_path text,
  reviewed boolean not null default false,
  review_note text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists public.client_error_logs (
  id uuid primary key default gen_random_uuid(),
  uid uuid references public.users(id) on delete set null,
  message text not null,
  stack text,
  route text,
  created_at timestamptz not null default now()
);

create table if not exists public.data_deletion_logs (
  id uuid primary key default gen_random_uuid(),
  target_uid uuid not null,
  ticket text not null,
  actor text not null,
  created_at timestamptz not null default now()
);

-- Helper functions for RLS (custom claims in app_metadata are the source of truth)
create or replace function public.is_active_user() returns boolean
language sql stable security definer as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'status') = 'active', false);
$$;

create or replace function public.current_role() returns text
language sql stable security definer as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '');
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer as $$
  select public.is_active_user() and public.current_role() = 'admin';
$$;

create or replace function public.is_teacher() returns boolean
language sql stable security definer as $$
  select public.is_active_user() and public.current_role() = 'teacher';
$$;

create or replace function public.is_student() returns boolean
language sql stable security definer as $$
  select public.is_active_user() and public.current_role() = 'student';
$$;

-- Enable RLS on all tables (default-deny for client writes; Edge Functions use service_role)
alter table public.users enable row level security;
alter table public.role_audit_logs enable row level security;
alter table public.exams enable row level security;
alter table public.questions enable row level security;
alter table public.answer_keys enable row level security;
alter table public.assignments enable row level security;
alter table public.accommodations enable row level security;
alter table public.attempts enable row level security;
alter table public.identity_verifications enable row level security;
alter table public.proctoring_events enable row level security;
alter table public.client_error_logs enable row level security;
alter table public.data_deletion_logs enable row level security;

-- Read-only RLS policies
create policy "users_select_own_or_admin" on public.users
  for select using (public.is_admin() or (public.is_active_user() and auth.uid() = id));

create policy "role_audit_logs_admin_select" on public.role_audit_logs
  for select using (public.is_admin());

create policy "exams_select_rbac" on public.exams
  for select using (
    public.is_admin()
    or (public.is_teacher() and teacher_uid = auth.uid())
    or (public.is_student() and status <> 'draft' and exists (
      select 1 from public.assignments a where a.exam_id = exams.id and a.student_uid = auth.uid()
    ))
  );

create policy "questions_select_teacher_or_admin" on public.questions
  for select using (
    public.is_admin()
    or (public.is_teacher() and exists (
      select 1 from public.exams e where e.id = questions.exam_id and e.teacher_uid = auth.uid()
    ))
  );

create policy "answer_keys_select_teacher_or_admin" on public.answer_keys
  for select using (
    public.is_admin()
    or (public.is_teacher() and exists (
      select 1 from public.exams e where e.id = answer_keys.exam_id and e.teacher_uid = auth.uid()
    ))
  );

create policy "assignments_select_rbac" on public.assignments
  for select using (
    public.is_admin()
    or (public.is_student() and student_uid = auth.uid())
    or (public.is_teacher() and exists (
      select 1 from public.exams e where e.id = assignments.exam_id and e.teacher_uid = auth.uid()
    ))
  );

create policy "accommodations_select_rbac" on public.accommodations
  for select using (
    public.is_admin()
    or (public.is_student() and student_uid = auth.uid())
    or (public.is_teacher() and exists (
      select 1 from public.exams e where e.id = accommodations.exam_id and e.teacher_uid = auth.uid()
    ))
  );

create policy "attempts_select_rbac" on public.attempts
  for select using (
    public.is_admin()
    or (public.is_student() and student_uid = auth.uid())
    or (public.is_teacher() and teacher_uid = auth.uid())
  );

create policy "identity_verifications_select_rbac" on public.identity_verifications
  for select using (
    public.is_admin()
    or (public.is_student() and student_uid = auth.uid())
    or (public.is_teacher() and teacher_uid = auth.uid())
  );

create policy "proctoring_events_select_rbac" on public.proctoring_events
  for select using (
    public.is_admin()
    or (public.is_student() and student_uid = auth.uid())
    or (public.is_teacher() and teacher_uid = auth.uid())
  );

create policy "client_error_logs_admin_select" on public.client_error_logs
  for select using (public.is_admin());

create policy "data_deletion_logs_admin_select" on public.data_deletion_logs
  for select using (public.is_admin());
