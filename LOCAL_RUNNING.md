# Veritas Exam — Complete Local Running Guide

This guide walks you step by step through running **Veritas Exam** completely locally using the **Firebase Emulator Suite** (Auth, Firestore, Cloud Functions, Storage, and Emulator UI), creating your first Admin / Teacher / Student accounts, testing every feature end to end, running unit/rules/E2E tests, and troubleshooting common issues.

> **Important Note on App Check / reCAPTCHA**
> reCAPTCHA / Firebase App Check is intentionally **disabled** (`enforceAppCheck: false` in Cloud Functions and no `firebase/app-check` initialization in `frontend/src/firebase.ts`) so you can run and test everything locally against the emulators. **Re-enable App Check before deploying to production.**

---

## 1. Project Details & Local Emulator Ports

- **Firebase Project ID:** `gen-lang-client-0420855913`
- **Named Firestore Database ID:** `ai-studio-221bde45-e994-4463-b83d-cdb12a3e7932`
- **Local URLs & Ports (from `firebase.json`):**
  - Frontend Dev Server (Vite): `http://localhost:3000/?emulators=1` *(must include `?emulators=1` to connect to emulators)*
  - Firebase Emulator UI: `http://localhost:4000`
  - Auth Emulator: `127.0.0.1:9099`
  - Functions Emulator: `127.0.0.1:5001`
  - Firestore Emulator: `127.0.0.1:8080`
  - Storage Emulator: `127.0.0.1:9199`
  - Hosting Emulator (optional preview): `127.0.0.1:5000`

---

## 2. Prerequisites (Install Once)

Verify or install these tools on your machine:

1. **Node.js 22+** and **npm**
   ```bash
   node -v
   npm -v
   ```
   *(If you use `nvm`, run `nvm install 22 && nvm use 22`.)*

2. **Java JDK 25+** *(required by Firebase Emulators)*
   ```bash
   java -version
   ```
   - macOS (Homebrew): `brew install openjdk`
   - Ubuntu/Debian: `sudo apt update && sudo apt install -y default-jdk`
   - Windows: Install Adoptium Temurin JDK 25+ from `https://adoptium.net/` and ensure `java` is on your `PATH`.

3. **Firebase CLI**
   ```bash
   npm install -g firebase-tools
   firebase --version
   ```

4. **Log in to Firebase CLI (only if needed for deploy/project lookup):**
   ```bash
   firebase login
   ```
   *(Running emulators locally works offline without deploying anything to the cloud.)*

---

## 3. Install All Project Dependencies

Open a terminal in the **root folder** of the repository (the folder containing `firebase.json` and `package.json`) and run:

```bash
npm install
npm --prefix frontend install
npm --prefix backend/functions install
```

*(Optional)* Check that `backend/functions` compiles cleanly:

```bash
npm run build:functions
```

---

## 4. Configure Environment Variables

### 4.1 Frontend Environment (Optional for Emulator Mode)
`frontend/src/firebase.ts` automatically falls back to `firebase-applet-config.json` when values are omitted. If you want an explicit local override file, copy the example:

```bash
cp frontend/.env.example frontend/.env.local
```

Then (optionally) fill in `frontend/.env.local` using the values from `firebase-applet-config.json`:

```env
VITE_FIREBASE_ENV="development"
VITE_FIREBASE_API_KEY="YOUR_WEB_API_KEY"
VITE_FIREBASE_AUTH_DOMAIN="gen-lang-client-0420855913.firebaseapp.com"
VITE_FIREBASE_PROJECT_ID="gen-lang-client-0420855913"
VITE_FIREBASE_STORAGE_BUCKET="gen-lang-client-0420855913.firebasestorage.app"
VITE_FIREBASE_APP_ID="YOUR_WEB_APP_ID"
VITE_FIREBASE_DATABASE_ID="ai-studio-221bde45-e994-4463-b83d-cdb12a3e7932"
```

### 4.2 Cloud Functions Environment (**Required** for Named Firestore DB)
`backend/functions/src/security/app.ts` reads `FIRESTORE_DATABASE_ID`. Without it, Cloud Functions would write to `(default)` instead of `ai-studio-221bde45-e994-4463-b83d-cdb12a3e7932`, causing the frontend and backend to see different databases.

Create **`backend/functions/.env.local`** with this single line:

```env
FIRESTORE_DATABASE_ID=ai-studio-221bde45-e994-4463-b83d-cdb12a3e7932
```

*(Tip: You can also pass `FIRESTORE_DATABASE_ID=ai-studio-221bde45-e994-4463-b83d-cdb12a3e7932` directly in the shell when starting emulators.)*

---

## 5. Build Cloud Functions

Whenever you edit any file under `backend/functions/src/`, rebuild before starting (or reloading) the Functions emulator:

```bash
npm run build:functions
```

Confirm `backend/functions/lib/index.js` was generated with no errors.

---

## 6. Start the Firebase Emulator Suite (Terminal 1)

Keep **Terminal 1** open while testing.

### macOS / Linux / Git Bash:
```bash
FIRESTORE_DATABASE_ID=ai-studio-221bde45-e994-4463-b83d-cdb12a3e7932 \
  firebase emulators:start --project gen-lang-client-0420855913 --only auth,functions,firestore,storage
```

### Windows PowerShell:
```powershell
$env:FIRESTORE_DATABASE_ID="ai-studio-221bde45-e994-4463-b83d-cdb12a3e7932"
firebase emulators:start --project gen-lang-client-0420855913 --only auth,functions,firestore,storage
```

### Persist Local Data Between Restarts (Optional)
To keep your test users, exams, and attempts after stopping the emulator, add `--import` and `--export-on-exit`:

```bash
FIRESTORE_DATABASE_ID=ai-studio-221bde45-e994-4463-b83d-cdb12a3e7932 \
  firebase emulators:start \
    --project gen-lang-client-0420855913 \
    --only auth,functions,firestore,storage \
    --import=./.emulator-data \
    --export-on-exit=./.emulator-data
```

When ready, open the **Emulator UI** in your browser:
- `http://localhost:4000`

You should see **Auth**, **Firestore**, **Functions**, and **Storage** running, and the terminal should list all **29 exported Cloud Functions**.

---

## 7. Start the Frontend App (Terminal 2)

Open a **second terminal** in the repository root and run:

```bash
npm run dev
```

Now open the app in your browser **with `?emulators=1`**:

```text
http://localhost:3000/?emulators=1
```

> **Crucial:** Always include `?emulators=1` on localhost when testing with emulators!
> Without `?emulators=1`, `frontend/src/firebase.ts` will try to talk to the live cloud Firebase project instead of `127.0.0.1:9099 / 8080 / 5001 / 9199`.

*(Keep `?emulators=1` when navigating directly to routes like `http://localhost:3000/login?emulators=1`. Once the SPA loads with `?emulators=1`, internal React Router links stay connected to the emulators for that browser tab session. If you refresh on a different path, include `?emulators=1` again.)*

---

## 8. Create Your First Local Users (Admin, Teacher, Student)

Because all accounts start as `student` and require a verified email, follow these exact steps:

### Step 8.1 — Sign Up Accounts in the App
Open `http://localhost:3000/login?emulators=1`, switch to the **Create account** tab, and register three test users (example):
1. `admin@local.test` (will be promoted to **Admin**)
2. `teacher@local.test` (will be promoted to **Teacher**)
3. `student@local.test` (stays **Student**)

### Step 8.2 — Verify Their Emails in the Auth Emulator
1. Open the Emulator UI at `http://localhost:4000/auth`.
2. For each of `admin@local.test`, `teacher@local.test`, and `student@local.test`:
   - Click the three dots / **Edit user** icon.
   - Check **Email verified** (or paste the verification link printed in **Terminal 1** into your browser).
   - Click **Save**.
3. Sign out and sign back in on the app so the ID token picks up `email_verified: true` and runs `initializeProfile` to create each user's Firestore profile in `users/{uid}`.

### Step 8.3 — Promote Your First Admin Account
You can promote `admin@local.test` using **either** the bootstrap script (recommended) **or** manually in the Emulator UI.

#### Option A: Run `scripts/bootstrap-first-admin.mjs` Against the Emulator

First run a **dry-run** (no changes made):

```bash
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
NODE_PATH=backend/functions/node_modules \
node scripts/bootstrap-first-admin.mjs \
  --project gen-lang-client-0420855913 \
  --database ai-studio-221bde45-e994-4463-b83d-cdb12a3e7932 \
  --email admin@local.test
```

Then **apply** the promotion:

```bash
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
NODE_PATH=backend/functions/node_modules \
node scripts/bootstrap-first-admin.mjs \
  --project gen-lang-client-0420855913 \
  --database ai-studio-221bde45-e994-4463-b83d-cdb12a3e7932 \
  --email admin@local.test \
  --apply \
  --confirm=GRANT_FIRST_ADMIN
```

*(Note: on Windows PowerShell, set `$env:FIREBASE_AUTH_EMULATOR_HOST="127.0.0.1:9099"`, `$env:FIRESTORE_EMULATOR_HOST="127.0.0.1:8080"`, and `$env:NODE_PATH="backend/functions/node_modules"` before running `node ...`. The script uses `applicationDefault()`, so if it complains about missing ADC locally, use Option B below or run `gcloud auth application-default login`.)*

#### Option B: Promote Directly in the Emulator UI (Fastest for Local Testing)
1. In `http://localhost:4000/auth`, edit `admin@local.test`:
   - Set **Custom Claims** to:
     ```json
     {"role":"admin","status":"active"}
     ```
   - Ensure **Email verified** is checked and click **Save**.
2. In `http://localhost:4000/firestore` (select database `ai-studio-221bde45-e994-4463-b83d-cdb12a3e7932`), open `users/<admin-uid>`:
   - Set field `role` = `"admin"`
   - Set field `status` = `"active"`

### Step 8.4 — Promote Teacher via the Admin Dashboard
1. Sign out and sign back in as `admin@local.test` at `http://localhost:3000/login?emulators=1`.
2. You will land on `/admin`.
3. In **Users and roles**, find `teacher@local.test`, change Role to **Teacher**, add an optional reason, click **Save**, and confirm.
4. Check the **Role audit log** table below — the immutable entry appears immediately.

---

## 9. End-to-End Local Walkthrough (Verify Every Feature)

1. **Teacher (`/teacher`):**
   - Sign in as `teacher@local.test` → create a new exam (**New exam**).
   - **Questions tab:** Add an MCQ question (with answer key) and a short-answer/essay question (with rubric notes).
   - **Assignments tab:** Assign `student@local.test`. Test the inline **Accommodations** editor (`Waive camera`, `Waive microphone`, `Waive fullscreen`, `Allow in-person ID check`).
   - **Settings tab:** Publish the exam (status becomes `Published`).
   - *(Optional)* After a student starts an attempt, test **post-start question correction** in the Questions tab and verify the **Correction history** log.

2. **Student (`/student`):**
   - Sign in as `student@local.test` (in a separate incognito window or after signing out).
   - Verify any assigned **accommodation badges** (`No camera`, `No mic`, `No fullscreen`, `In-person ID`) appear on the exam card.
   - Click **Identity check** → upload/capture a test selfie and ID card photo (manual review only — no face matching).
   - Click **Start exam** → accept proctoring consent (confirm waived camera/mic checkboxes are disabled if waived) → answer questions (wait ~1.2s for autosave) → trigger a tab switch or copy event to test flagging → click **Submit exam**.

3. **Teacher Review, Grading & CSV Export:**
   - Open the exam → **Identity** tab → filter/search → **Load photos for inspection** → **Approve** (or **Reject** with a note).
   - **Attempts** tab → verify progress, flags, warnings, search/status filters, and test **Warn** / **Terminate**.
   - **Alerts** tab → filter by review status/severity/search → load snapshot (if camera enabled) → **Dismiss** or **Confirm**.
   - **Grading** tab → click **Score MCQs** → enter score & feedback for written responses → **Save grade** → **Publish results** → click **Export CSV** to download grades.

4. **Student Published Results:**
   - Back on `/student`, refresh → click **View results** on the published exam to inspect the per-question breakdown and teacher feedback.

5. **Admin Operational Panels (`/admin`):**
   - Search and filter **Users and roles**, search **Role audit log**, inspect **Data deletion receipts**, and review **Client error reports**.

---

## 10. Running Automated Tests & Verification

Run these commands from the **repository root**:

### Lint & Type-Check (Frontend + Backend)
```bash
npm run lint
```

### Build Frontend & Cloud Functions
```bash
npm run build
npm run build:functions
```

### Unit Tests (No Java Required)
```bash
npm test
```
*(Runs `frontend/tests/*.test.ts` and `backend/functions/tests/*.test.ts`.)*

### Firestore & Storage Security Rules Tests (Requires Java JDK 25+)
```bash
npm run test:rules
```
*(Runs all 7 rule suites under `backend/tests/rules/*.test.ts` against local emulators.)*

### Playwright End-to-End Tests (First-Time Install + Run)
```bash
npm --prefix frontend install -D @playwright/test
npx --prefix frontend playwright install chromium
npm run test:e2e
```

---

## 11. Optional Local Privacy Script (`delete-student-data.mjs`)

Always runs in **dry-run** mode unless `--confirm` is passed:

```bash
# Dry-run preview
node scripts/delete-student-data.mjs --uid=<STUDENT_UID> --ticket=LOCAL-TEST-01

# Delete in local emulator (explicitly set emulator hosts!)
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
FIREBASE_STORAGE_EMULATOR_HOST=127.0.0.1:9199 \
FIRESTORE_DATABASE_ID=ai-studio-221bde45-e994-4463-b83d-cdb12a3e7932 \
node scripts/delete-student-data.mjs --uid=<STUDENT_UID> --ticket=LOCAL-TEST-01 --confirm
```

---

## 12. Common Troubleshooting

| Symptom | Cause | Fix |
| :--- | :--- | :--- |
| **`java: not found` or Emulator fails to start** | Java JDK 25+ missing or not in `PATH`. | Install JDK 25+ and verify `java -version`. |
| **App hits cloud Firebase instead of local emulators** | URL is missing `?emulators=1`. | Open `http://localhost:3000/?emulators=1`. |
| **Functions succeed but frontend sees empty data (or vice versa)** | Database ID mismatch between frontend and Functions. | Ensure `backend/functions/.env.local` has `FIRESTORE_DATABASE_ID=ai-studio-221bde45-e994-4463-b83d-cdb12a3e7932`, rebuild with `npm run build:functions`, and restart emulators. |
| **Role change doesn't take effect in UI** | Browser still has old cached ID token. | Sign out and sign back in (or refresh the page after a moment). |
| **Port already in use (`3000`, `4000`, `5001`, `8080`, `9099`, `9199`)** | Previous dev server or emulator process still running. | Stop the old process (`Ctrl+C` or kill the PID using that port) and restart. |
| **Storage upload fails locally** | Storage emulator not started or missing `?emulators=1`. | Confirm `storage` is included in `--only auth,functions,firestore,storage` and port `9199` is listening. |
| **TypeScript / `tsc: not found` in `backend/functions`** | Dependencies not installed in `backend/functions`. | Run `npm --prefix backend/functions install`. |
| **Self-hosted AI model folders look empty** | `frontend/public/models/` and `frontend/public/wasm/` contain `.gitkeep`. | Normal! Proctoring runs pure local browser detectors (tab switch, blur, fullscreen exit, copy/paste, camera/mic loss, audio RMS spike, JPEG canvas snapshots) with zero external CDN requests. |

---

## 13. Before Deploying to Production

When you finish testing locally and prepare for any real/production deployment:

1. **Re-enable Firebase App Check (reCAPTCHA Enterprise/v3)** in `frontend/src/firebase.ts`, restore `enforceAppCheck: true` on Cloud Functions callables, and enforce App Check in the Firebase Console for Firestore, Storage, and Functions.
2. **Review and test security rules** (`backend/firestore.rules`, `backend/storage.rules`) thoroughly using `npm run test:rules`.
3. **Verify Email/Password Auth** is enabled in the Firebase Console and `FIRESTORE_DATABASE_ID` is configured for deployed Cloud Functions.
4. Deploy explicitly via Firebase CLI:
   ```bash
   npm run build && npm run build:functions
   firebase deploy --only firestore:rules,firestore:indexes,storage,functions,hosting --project gen-lang-client-0420855913
   ```
