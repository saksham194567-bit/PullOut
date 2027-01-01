<p align="center">
  <img src="./pullout-brand/pullout-icon.svg" width="88" height="88" alt="PullOut app icon" />
</p>

<h1 align="center">PullOut</h1>

<p align="center"><strong>Know you're ready.</strong><br />
An exam countdown and focus timer that also tells you what to study next.</p>

<p align="center">
  <img alt="Version 0.2.0" src="https://img.shields.io/badge/version-0.2.0-10B981?style=flat-square" />
  <img alt="Phase 1 shipped" src="https://img.shields.io/badge/phase%201-shipped-10B981?style=flat-square" />
  <img alt="React 18" src="https://img.shields.io/badge/React-18-0B0B0F?style=flat-square" />
  <img alt="TypeScript 5" src="https://img.shields.io/badge/TypeScript-5-0B0B0F?style=flat-square" />
  <img alt="Vite 6" src="https://img.shields.io/badge/Vite-6-0B0B0F?style=flat-square" />
  <img alt="Local-first" src="https://img.shields.io/badge/data-local--first-0B0B0F?style=flat-square" />
  <img alt="College workspace: Supabase" src="https://img.shields.io/badge/college%20workspace-Supabase%20(optional)-3ECF8E?style=flat-square" />
</p>

<p align="center">
  <a href="https://saksham194567-bit.github.io/PullOut/"><strong>Showcase</strong></a> ·
  <a href="https://saksham194567-bit.github.io/PullOut/app/"><strong>Open the app</strong></a>
</p>

---

PullOut is a **local-first study planner for every kind of student** — School & Boards, JEE, NEET, college semesters, and Other / UPSC. It counts down to your exams, runs a deadline-based focus timer, and turns your syllabus into a **Readiness Score** so you always know which chapter to open next.

It also includes an optional **College workspace** tab: institutes → departments, join-by-code students, Dean/HOD admins, exam timetables pushed manually or from a PDF, phone notifications, skill roadmaps, shared announcements and **smart student cards** (academic profile, skills, projects and certifications). Personal streaks, focus hours, XP, levels and badges live outside College on the personal Home dashboard. The College workspace is completely separate from your personal local-first data and only turns on after you connect a Supabase project.

It rebuilds the parts students loved in *Exam Countdown & Study Planner* (4.6★, 100K+ downloads) — streaks, countdowns, focus sessions — and fixes what they didn't: timers that stop, setup screens that trap you, purchases that never activate, and data that vanishes.

## The readiness loop

1. **Add your syllabus** — subjects → chapters, each with a weight (1–100, default 10) and a status.
2. **Get a Readiness Score** — a weighted average of chapter progress, shown per subject and per exam.
3. **Study Today's Top 3** — up to three chapters from upcoming exams, weakest status first, heavier weight first, sooner exam first.
4. **Watch it move** — complete a focus session on a *Not started* chapter and it moves to *Learning*. Done chapters come back around as *Revision due*.

### What's live in v0.2.0 (Phase 1)

| Area | What you get |
|---|---|
| **Tracks & templates** | Five student tracks; exams from JEE Main 2027, NEET UG 2027, UPSC Prelims 2027, Board Exams 2027, End Semester Exams — or any custom name and date. |
| **Readiness Score** | Per-subject and whole-exam weighted score with a progress ring; a chapter counts as mastered once it is Revised or Mock-tested. |
| **Today's Top 3** | Ranked chapters on Home, one tap opens Focus with that chapter pre-selected. Mock-tested chapters drop out. |
| **Revision due** | Done chapters get a *Revise* nudge, Revised chapters get a *Mock* nudge — up to four on Home. |
| **Chapter-linked focus** | Deadline-based timer (15 / 25 / 50 min or custom) tagged to an exam, subject, chapter and goal (Learn / Practice / Revise / Mock). Keeps counting while the app is closed and logs itself when you return. |
| **Home** | Dual metric (Readiness + focus minutes/streak), next-exam countdown, **personal achievements** (orange streak & focus dashboard, XP/levels, local badge shelf), Top 3, revision due, 16-week activity heatmap, coming up. |
| **Expenses (optional)** | Per-exam spend in exam fee, books, coaching, materials and other. Off by default, hides in one tap without deleting, never shown on Home. |
| **Onboarding** | Three steps, every one skippable, progress saved as you go. |
| **Data** | Everything stays in your browser's local storage. One-file JSON export and import; v1 backups migrate automatically. |
| **Mobile-safe UI** | Checked at 320, 360, 390, 768 and 1280px; safe-area insets; short-phone Focus screen compaction. |
| **Battery-friendly** | No wake locks, no background polling — remaining time is computed from stored deadlines. |

### Planned (not live yet)

- **Phase 2:** PDF / photo syllabus import (OCR), exam and revision reminders, mock-test log with score trends, PYQ checklist per chapter, shareable progress cards, home-screen widgets, encrypted cloud backup with multi-device sync, CSV export.
- **Phase 3:** AI study plans (a separate add-on), adaptive daily targets, predicted score bands, shared syllabus packs, accounts with server-side cross-device Premium entitlement.

Nothing in Phase 2 or 3 is available or on sale today. The app and showcase label every planned item as planned.

## Repository layout

```text
PullOut/
├─ pullout-app/            # The app — React 18 + TypeScript + Vite (v0.2.0)
│  ├─ src/
│  │  ├─ App.tsx           # App shell, hash router, state wiring
│  │  ├─ screens/          # Onboarding, Home, Exams, ExamDetail, Timer, Settings, College
│  │  ├─ components/       # Ring, Heatmap, ExamExpenses, AddExamSheet, Icons, Logo
│  │  │  └─ college/       # Auth, admin console, student workspace, student cards
│  │  ├─ lib/              # types, store, syllabus, time, tracks, presets, cloud, push
│  │  └─ styles.css        # Obsidian + emerald design system
│  ├─ public/              # icon.svg, manifest.webmanifest, sw.js (push only)
│  ├─ .env.example         # Supabase URL, anon key, VAPID public key
│  └─ index.html · vite.config.ts · tsconfig.json · package.json
├─ supabase/               # Optional College workspace backend
│  ├─ migrations/          # Schema, RLS, RPCs, storage bucket, realtime
│  ├─ functions/           # parse-timetable (PDF/OCR) + notify-publish (push)
│  └─ config.toml
├─ web/                    # Showcase / marketing site — static HTML, CSS, JS + Vite dev server
│  ├─ index.html
│  ├─ styles.css
│  ├─ app.js               # tabs, live countdowns, focus-timer demo, scroll spy
│  ├─ assets/icon.svg
│  └─ README.md
├─ pullout-brand/          # Flat logo kit: marks, lockups, icons and preview.html
├─ docs/
│  └─ PullOut_PRD.md       # Product requirements (v1.1): F1–F8, D1–D7, roadmap, traceability
└─ .gitignore
```

## Getting started

Requires **Node 18+** (tested on Node 24) and npm.

### Run the app

```powershell
cd pullout-app
npm install
npm run dev        # http://localhost:5173
```

Other scripts:

```powershell
npm run build      # production build → dist/
npm run preview    # serve the production build
```

Type-check with `npx tsc --noEmit`.

### College workspaces (optional, requires Supabase)

The **College** tab is disconnected from personal exam data. Without the env vars below it shows a setup checklist and the rest of PullOut still works offline. With Supabase configured it adds:

- **Institute → Department workspaces.** The Dean (`institute_admin`) creates the institute; a whitelisted HOD (`department_admin`) creates a department such as CSE and gets a 6-character join code.
- **Students join with email magic link / code, plus a join code**, and wait for HOD approval. Only approved students see the department workspace. Email sign-in works immediately with Supabase's email provider; configure custom SMTP for full-class volume and cross-device code sign-in. Google OAuth is optional and disabled in the current setup.
- **Exam timetables.** HODs add rows manually or upload the official PDF. Text PDFs are parsed automatically (`unpdf`); scanned PDFs use OCR.space when `OCR_API_KEY` is set, otherwise the admin is asked to type the rows. Everything is saved as a draft and only becomes visible after **Publish & notify students**.
- **Phone + in-app notifications.** Publishing writes notifications for every approved student and sends Web Push to subscribed devices (service worker + VAPID). Students enable alerts from the workspace header and add PullOut to their Home Screen on iOS.
- **Skill roadmaps.** Admins publish roadmaps (`Title | Resource URL | Description` per line); students cycle items through To start → Learning → Done, and admins see completion on each student card.
- **Announcements** for notices that are not timetables.
- **Student cards.** Each student fills SGPA by semester, CGPA, skills (1–5), projects and certifications. Only that student and approved admins of their department (and the Dean of the parent institute) can read them. Students can tap **+ Add exam** on a published paper to copy it into their personal local PullOut exams.
- **Smart student cards.** Approved students fill their card with SGPA, CGPA, skills, projects and certifications. HOD/Dean see a searchable/sortable smart card grid and tap a card to open the profile sheet with full card details. College stays focused on student cards, timetables, shared roadmaps/resources and important notices.
- **Personal achievements & streak (outside College).** The personal Home dashboard shows an orange **Streak & Focus** panel with local focus streak, focus minutes today, focus hours, 1-hour daily goal progress and criteria; personal XP/levels (Spark → Maker → Builder → Achiever → Trailblazer) and 10 local badges based on focus minutes, focus streaks, chapter mastery, exam readiness and exam planning. All personal achievement data is computed from local PullOut state and stays on the device — it is never uploaded to College.

#### One-time backend setup

1. **Create a free Supabase project** at [supabase.com](https://supabase.com). Copy the Project URL and the `anon` public key from **Project Settings → API**.

2. **Install and log in to the Supabase CLI**, link the project, and push the schema:

   ```powershell
   supabase login
   supabase link --project-ref <your-project-ref>
   supabase db push
   ```

   The migration seeds the admin whitelist with the Dean (`saksham194567@gmail.com`) and HOD (`saksham.singhsk.cs26@ggits.net`). To change them later, edit `public.admin_whitelist` in the SQL editor (or update the seed in the migration).

3. **Configure email sign-in.** In Supabase **Authentication → Providers → Email**, keep Email enabled and **disable Google** (Google OAuth is not used in the current setup). Under **Authentication → URL Configuration**, set the Site URL to your app URL and add redirect URLs for `http://localhost:5173/**` and your production app URL (including `/**`), e.g. `https://<you>.github.io/PullOut/app/**`. For full-class volume and cross-device code sign-in, configure custom SMTP under **Authentication → SMTP Settings** and include `{{ .Token }}` in the Magic Link email template.

4. **Generate Web Push keys** (VAPID):

   ```powershell
   npx web-push generate-vapid-keys
   ```

   Copy the **public** key into `pullout-app/.env` as `VITE_VAPID_PUBLIC_KEY`. Copy both keys and a contact subject into Supabase function secrets:

   ```powershell
   supabase secrets set VAPID_PUBLIC_KEY="<public-key>" VAPID_PRIVATE_KEY="<private-key>" VAPID_SUBJECT="mailto:saksham194567@gmail.com"
   ```

5. **Optional OCR for scanned PDFs.** Get a free API key at [ocr.space](https://ocr.space/ocrapi) and add it as a secret (without it, scanned PDFs still save and can be typed manually):

   ```powershell
   supabase secrets set OCR_API_KEY="<your-ocr-space-key>"
   ```

6. **Deploy the two Edge Functions** (they authorise requests themselves; `verify_jwt = false` is set in `supabase/config.toml`):

   ```powershell
   supabase functions deploy parse-timetable
   supabase functions deploy notify-publish
   ```

7. **Configure the app.** Copy `pullout-app/.env.example` to `pullout-app/.env` and fill in:

   ```dotenv
   VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon-public-key>
   VITE_VAPID_PUBLIC_KEY=<vapid-public-key>
   ```

   Restart `npm run dev` (or rebuild for production). Never put the Supabase service-role key or VAPID private key in the frontend env file. For the GitHub Pages workflow, add the same three names (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY`) as repository **Actions variables** under **Settings → Secrets and variables → Actions → Variables**; the deploy workflow injects them at build time.

8. **First run.** Open **College**:
   - Dean signs in with email → creates the institute workspace.
   - HOD signs in with email → creates the department (e.g. CSE) and shares the join code.
   - Students sign in with email → enter the code → HOD approves them under **Members**.
   - HOD creates a timetable (upload PDF or add rows), reviews the draft, and publishes. Students get an in-app alert and a phone push if they enabled alerts.

> **Deploying the app:** env vars are baked in at build time. Build with the `.env` values present (or set `VITE_*` repository variables/secret in CI). Push notifications require HTTPS (or `localhost`) and, on iPhone/iPad, the app added to the Home Screen (iOS 16.4+). The service worker intentionally never caches app files, so updates are never stale.

### Run the showcase site

```powershell
cd web
npm install
npm run dev        # http://localhost:5180
```

Every **Open PullOut** button points to `http://localhost:5173/`. Point it at a deployed app with `?app=https://your-app-url` or edit the `data-app-link` hrefs in `web/index.html`. The site is plain static files — deploy `web/` (or its `dist/`) to any static host, or open `index.html` directly.

## How the Readiness Score works

Each chapter has a weight (1–100) and one of five statuses:

| Status | Factor |
|---|---|
| Not started | 0% |
| Learning | 35% |
| Done | 75% |
| Revised | 95% |
| Mock-tested | 100% |

**Readiness = Σ (weight × status factor) ÷ Σ weight**, computed for each subject and for the whole exam. An exam with no chapters shows no score yet. A chapter counts as *mastered* when it is **Revised** or **Mock-tested**.

Focus minutes and streak share Home's top card with readiness, so the score is always shown next to the effort behind it.

## Data & privacy

- **Personal PullOut data** — exams, syllabus, expenses, sessions, profile and the running timer — lives in `localStorage` under **`pullout.state.v2`** (schema `version: 2`).
- Legacy `pullout.state.v1` data and v1 backup files are migrated automatically on load or import.
- **Settings → Export** writes a single JSON backup; **Import** restores it on any browser or device.
- **College workspace (optional).** Nothing leaves the device unless you connect a Supabase project and sign in from the **College** tab. When enabled, only workspace data is stored in your Supabase project: your sign-in email and name, workspace membership/approval status, timetables (and uploaded timetable PDFs in a private bucket), announcements, roadmaps and progress, student card details, and push subscription endpoints. Personal focus sessions, streaks, XP and badges remain local and are never uploaded. (The earlier `student_engagement` migration remains in the database but is no longer used by the College UI.) Row-Level Security limits each student's data to themselves and their department admins (plus the parent institute's Dean); pending members see nothing. Personal exams, syllabus, expenses and focus sessions are never uploaded — copying a timetable paper with **+ Add exam** creates a local copy only.
- Without Supabase env vars, the app makes no network requests (the showcase page loads Poppins and Inter from Google Fonts).

## Tech stack

- **App:** React 18, TypeScript 5, Vite 6, hand-written CSS with custom properties, hash-based routing. No UI framework, no state library. Personal data has no backend; the optional College workspace uses Supabase (Auth, Postgres + RLS, Storage, Realtime, Edge Functions) and Web Push with VAPID.
- **Showcase:** semantic HTML, one stylesheet, a small vanilla JS module (tabs, countdowns, timer demo, reveal animations).
- **Brand:** Emerald `#10B981` on Obsidian `#0B0B0F`, Poppins for display and Inter for text, flat logo with no gradients or mascots.

## Documentation

- [`docs/PullOut_PRD.md`](./docs/PullOut_PRD.md) — product requirements: review → fix traceability (F1–F8), Phase 1 differentiation (D1–D7), acceptance checklist, roadmap and non-functional requirements.
- [`web/README.md`](./web/README.md) — showcase site sections, live vs planned content rules and how to link it to an app URL.
- Obsidian (local vault): `PullOut/Smart Student Cards & Engagement.md` — final architecture: local personal achievements/streak/badges on Home, College smart cards/timetables/resources/notices, and earlier engagement migration history.

## Status

**Early access · v0.2.0 · Phase 1 shipped + optional College workspace.** Free while in early access: no accounts, no payments, no cloud needed — the readiness loop, timer, countdowns, expenses and JSON export/import all work offline in the browser. The College workspace is opt-in and requires your own free Supabase project.
