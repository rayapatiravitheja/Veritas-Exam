# Veritas Exam

Timed online examination and browser-proctoring platform built with React 19, TypeScript, Tailwind CSS v4, and Supabase. It solves the problem of running secure, server-timed assessments with isolated answer keys, manual identity verification, and auditable role-based access control on a free-tier cloud backend.

---

## Features

- **Role-Based Dashboards (Admin, Teacher, Student):** Collapsible vertical SaaS sidebar with role-specific accents (Indigo for Admin, Teal for Teacher, Blue for Student) and Light/Dark mode.
- **Admin Console:** Live KPI overview cards, user & role management, immutable role audit logs, SHA-256 deletion receipts, and redacted client error reports.
- **Teacher Exam Builder:** Create/publish/close timed exams, author MCQ and written questions with isolated answer keys, assign students, configure per-student accommodations, review identity checks & proctoring alerts, and auto-grade/publish results.
- **Student Exam Experience:** Identity verification upload, proctoring consent, strict fullscreen enforcement, server-synced countdown timer, and published score breakdown.
- **Browser-Only Proctoring:** Local detectors (tab switch, window blur, fullscreen exit, copy/paste, camera/mic loss, audio RMS spikes, JPEG snapshots) that flag events for manual teacher review—zero external CDN requests.

---

## Tech Stack

- **Frontend:** React 19, TypeScript (strict), Vite 6, React Router v7, Tailwind CSS v4
- **Backend & Database:** Supabase (Postgres + Row-Level Security, Supabase Auth, Supabase Storage, Deno/TypeScript Edge Functions)
- **Testing & Tooling:** Node.js test runner + `tsx`, ESLint 9, Playwright

---

## Installation

### Prerequisites

- Node.js 22+ and npm
- A free **Supabase** project

### Setup Commands

1. **Clone and install dependencies:**

   ```bash
   git clone https://github.com/rayapatiravitheja/Veritas-Exam.git
   cd Veritas-Exam
   npm install
   npm --prefix frontend install
   ```

2. **Configure environment variables:**
   Create `frontend/.env.local` (see `frontend/.env.example`):

   ```env
   VITE_SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
   VITE_SUPABASE_ANON_KEY="YOUR_PUBLISHABLE_KEY"
   ```

3. **Run database & storage migrations:**
   Execute these files in order in your Supabase **SQL Editor**:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_storage_buckets.sql`
   - `supabase/migrations/0003_fix_grants_and_rls.sql`
   - `supabase/migrations/0004_sync_auth_users_trigger.sql`

4. **Deploy Edge Functions:**

   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase functions deploy --no-verify-jwt
   ```

5. **Run locally:**
   ```bash
   npm run dev
   # Open http://localhost:3000/
   ```

---

## Usage

1. **Sign Up & Verify:** Register at `http://localhost:3000/login` and confirm your email. New accounts default to `student`.
2. **Bootstrap Admin:** Promote your first admin via `scripts/bootstrap-first-admin.mjs` (or SQL Editor), then sign in at `/admin` to promote teachers.
3. **Create & Take an Exam:**
   - **Teacher (`/teacher`):** Create a draft exam, add MCQ/written questions, assign student emails, and publish.
   - **Student (`/student`):** Open the assigned exam, accept proctoring consent, enter fullscreen, answer questions, and submit.

---

## Screenshots

### Admin Dashboard

<img width="1920" height="912" alt="admin-dashboard" src="https://github.com/user-attachments/assets/582b7808-0c18-49c7-ac85-864173e0eb4a" />

### Teacher Dashboard

<img width="1920" height="912" alt="teacher-dashboard" src="https://github.com/user-attachments/assets/8b278c13-c51f-437d-a666-27084f2c526a" />

### Student Dashboard

<img width="1920" height="912" alt="student-dashboard" src="https://github.com/user-attachments/assets/49b7515c-b10f-44d5-9edc-ccf715921124" />

---

## Project Structure

- `frontend/` — React 19 + Vite + TypeScript + Tailwind CSS v4 app, unit tests (`tests/`), and Playwright E2E scaffold (`e2e/`).
- `supabase/migrations/` — Postgres schema, RLS policies, Storage buckets, and auth user sync trigger.
- `supabase/functions/` — Deno/TypeScript Edge Functions for auth, exams, attempts, verification, proctoring, and grading.
- `scripts/` — CLI utilities (`bootstrap-first-admin.mjs`, `delete-student-data.mjs`).
- `.github/workflows/verify.yml` — GitHub Actions CI workflow.

---

## Future Improvements, Author, and License

- **Future Improvements:** Route-level code splitting (`React.lazy`), Realtime `attempts` notifications, and automated CI checks on Supabase migrations.
- **Author:** Rayapati Ravi Theja (`rayapatiravitheja@gmail.com`)
- **License:** MIT

[def]: admin-dashboard.png
