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
</p>

<p align="center">
  <a href="https://saksham194567-bit.github.io/PullOut/"><strong>Showcase</strong></a> ·
  <a href="https://saksham194567-bit.github.io/PullOut/app/"><strong>Open the app</strong></a>
</p>

---

PullOut is a **local-first study planner for every kind of student** — School & Boards, JEE, NEET, college semesters, and Other / UPSC. It counts down to your exams, runs a deadline-based focus timer, and turns your syllabus into a **Readiness Score** so you always know which chapter to open next.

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
| **Home** | Dual metric (Readiness + focus minutes/streak), next-exam countdown, Top 3, revision due, 16-week activity heatmap, coming up. |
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
│  │  ├─ screens/          # Onboarding, Home, Exams, ExamDetail, Timer, Settings
│  │  ├─ components/       # Ring, Heatmap, ExamExpenses, AddExamSheet, Icons, Logo
│  │  ├─ lib/              # types, store, syllabus, time, tracks, presets
│  │  └─ styles.css        # Obsidian + emerald design system
│  ├─ public/              # icon.svg, manifest.webmanifest
│  └─ index.html · vite.config.ts · tsconfig.json · package.json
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

- Everything — exams, syllabus, expenses, sessions, profile and the running timer — lives in `localStorage` under **`pullout.state.v2`** (schema `version: 2`).
- Legacy `pullout.state.v1` data and v1 backup files are migrated automatically on load or import.
- **Settings → Export** writes a single JSON backup; **Import** restores it on any browser or device.
- Nothing leaves the device. There is no account, no analytics and no server. (The showcase page loads Poppins and Inter from Google Fonts; the app itself makes no network requests.)

## Tech stack

- **App:** React 18, TypeScript 5, Vite 6, hand-written CSS with custom properties, hash-based routing. No UI framework, no state library, no backend.
- **Showcase:** semantic HTML, one stylesheet, a small vanilla JS module (tabs, countdowns, timer demo, reveal animations).
- **Brand:** Emerald `#10B981` on Obsidian `#0B0B0F`, Poppins for display and Inter for text, flat logo with no gradients or mascots.

## Documentation

- [`docs/PullOut_PRD.md`](./docs/PullOut_PRD.md) — product requirements: review → fix traceability (F1–F8), Phase 1 differentiation (D1–D7), acceptance checklist, roadmap and non-functional requirements.
- [`web/README.md`](./web/README.md) — showcase site sections, live vs planned content rules and how to link it to an app URL.

## Status

**Early access · v0.2.0 · Phase 1 shipped.** Free while in early access: no accounts, no payments, no cloud — the readiness loop, timer, countdowns, expenses and JSON export/import all work offline in the browser.
