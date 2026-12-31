# PRD — PullOut

| Field | Value |
|---|---|
| **Product name** | PullOut |
| **Version** | 1.1 |
| **Status** | Phase 1 implemented in app v0.2.0; Phases 2–3 planned |
| **Author** | Product |
| **Derived from** | Play Store listing "Exam Countdown & Study Planner" (a.k.a. "Poro Study") by LazyByte Labs — 4.6★, ~1.6K reviews, 100K+ downloads |
| **Platform focus** | Android-first (Play Store context), with cross-platform support (Android / iOS / Windows / Web) |

---

## 1. Executive summary

PullOut is a successor to the study-planning app "Exam Countdown & Study Planner" ("Poro Study"). The original has ~4.6★ / 1.6K reviews, but the reviews show a consistent set of unresolved problems:

- Timers stop working after being set.
- A ₹99 Lifetime Premium purchase works on Android but the app on Windows still shows the free version (no cross-platform entitlement sync).
- Premium payments sometimes don't activate ("money deducted but not activated", "paid but did not receive the premium package").
- Setup is a long, confusing wizard; users get stuck on the last intro page and can't finish.
- "Add exam" is not usable — users only have presets (e.g., JEE mains) and can't create their own.
- On small phones, the UI cuts off ("can't scroll", last page cut, "Continue for free" unreachable).
- Data can be lost if stored only locally ("my all time is deleted").

PullOut keeps what users liked (discipline tracking, study timers, exam countdowns, syllabus/homework planning) and fixes those issues with the design principles in Section 5.

**Differentiation (v1.1):** a countdown only tells a student that the exam is coming. PullOut answers the next question — *what should I study right now to be ready?* It does this with a syllabus-linked **Readiness Score**, a daily **Top 3** pulled from the weakest chapters, **revision-due** prompts, chapter-linked focus sessions, a **per-exam expense tracker**, and exam templates for every kind of student (school/Boards, JEE, NEET, college semester, other). Phase 1 of this plan is live in app v0.2.0.

## 2. Problem statement

Students preparing for exams (JEE, NEET, UPSC, school exams, etc.) currently use an app that:

1. Loses timers silently.
2. Doesn't honor purchases across devices.
3. Has a setup flow that dead-ends.
4. Doesn't let users define their own exams.
5. Breaks on small screens.
6. Can lose all data.

Beyond those bugs, countdown apps stop at the number of days left. Students still have to work out on their own which subject and chapter to open tonight, whether they have actually covered the syllabus, and how much the exam is costing them. PullOut closes that gap in Phase 1 (Section 6A).

The reviews are the source of truth for what to fix — every reliability feature below is tied to at least one review complaint.

## 3. Goals / Non-goals

### Goals
- A study app where a started timer always completes (or is explicitly cancelled/resumed).
- One account → one entitlement → Premium/AI access on every device the user installs.
- A setup that a new user can finish in ~3 steps, with skip available.
- Full support for custom exams, not just presets — for every student type, not only entrance-exam aspirants.
- A readiness loop: syllabus → readiness score → today's top 3 → focus session → status update → revision due.
- No cut-off UI on small phones.
- Data survives device loss (cloud backup) and can be exported.
- Battery-friendly by design.

### Non-goals (Phases 1–3)
- No desktop (Windows/macOS) native app at launch; cross-device sync via web (PWA) is the minimum.
- No social/sharing feeds, no leaderboards, no AI-generated study plans until Phase 3 (an explicit later phase, priced separately from Premium when introduced).
- No PDF/photo syllabus import, reminders, mock-test log, PYQ checklist, share cards or home-screen widgets before Phase 2 (see Section 7).

## 4. Target users

- **School & Boards (Classes 9–12):** many subjects, chapter tests, board exams; wants to tick off chapters and see readiness per subject.
- **JEE / NEET aspirants:** two-year syllabi, high-weight chapters, revision cycles, mock tests; wants weightage-aware prioritisation and a daily plan.
- **College semester students:** short 4–5 month run-up, few subjects with uneven weightage; wants a fast setup and an exam-readiness snapshot.
- **Other competitive exams (UPSC, CA, GATE, etc.):** custom subjects and chapters; wants flexibility with no preset lock-in.
- **Budget-conscious students:** exam fees, books, coaching and materials add up; wants a private, optional expense view per exam.
- **Users on small phones (320–480px CSS width).**

## 5. Design principles

1. **Timers are OS-native and persistent.** A timer keeps running even if the app is killed; missed ticks are computed from the deadline, not from tick counts.
2. **One account, one entitlement.** Purchases are verified server-side and unlock on all devices; failed activation shows a clear message, not a silent "free version".
3. **Setup is a 3-step wizard with skip.** No dead-end intro pages; progress is saved. Step 1 includes "What are you preparing for?" so templates fit the student.
4. **Exams are first-class.** Custom exam creation, templates for every student type, import/export.
5. **Layout is mobile-first and safe-area aware.** Tested at 320px; all CTAs reachable (including the Focus "Start focus" button above the bottom nav on 360×740).
6. **Data is backed up and exportable.** Cloud backup (opt-out), version history, JSON/CSV export, explicit deletion request handling. Everything works offline in localStorage first.
7. **Battery-friendly by design.** OS-native timers only; no wake locks, no polling.
8. **Show the next action, not just the countdown.** Every screen should answer "what now?" — readiness, top 3, revision due.
9. **Expenses are optional and private.** Off by default, per exam, hidden on one tap, never shown on the Home screen.

## 6. Key features (platform v1 — reliability and reach)

Delivery note: F1 (deadline-based timer), F3 (3-step skippable onboarding), F4 (custom exams + templates) and F5 (mobile-safe UI down to 320px) are implemented in the local-first app (v0.2.0), with JSON export/import for F6 and the countdown quality of F8. F2, F7 and cloud backup are planned platform work.

### F1 — Reliable study timer
- Start/pause/reset a countdown for a chosen duration (15 / 25 / 50 min or custom 1–240 min).
- Computes remaining time from an absolute deadline; survives closing the app, reload or lock.
- Sessions are stored; on reopening, a running timer has already completed and is logged automatically.
- Explicit states: Ready / Focusing / Paused; reset discards without logging.

### F2 — Cross-platform entitlement (planned)
- Sign in with a single account (Google account; email/password for others).
- Purchase (one-time Lifetime Premium, and the AI plan as a separate subscription, clearly labeled at purchase time).
- Server verifies the receipt and returns entitlement; entitlement is cached locally and refreshed on app start.
- One account → all devices: Android, iOS, Windows (via web), Web.
- If a device can't verify: show "Premium unavailable on this device" instead of "free version".

### F3 — Guided onboarding (3 steps, skippable)
1. Name + "What are you preparing for?" (School & Boards, JEE, NEET, College semester, Other / UPSC).
2. Next exam: template pre-filtered for the chosen track (JEE Main 2027, NEET UG 2027, UPSC Prelims 2027, Board Exams 2027, End Semester Exams) or custom name + date.
3. Summary of what was set up.
- "Skip" on every step; everything editable later in Settings.

### F4 — Exam management
- Create custom exams (name, date). No preset is mandatory.
- Template gallery with matching default subjects: School & Boards → Mathematics, Science, Social Studies, English; JEE → Physics, Chemistry, Mathematics; NEET → Physics, Chemistry, Biology; UPSC → General Studies, CSAT; College semester → add your own subjects.
- Open any exam to manage subjects, chapters and expenses.
- Export/import all data as JSON.

### F5 — Mobile-safe responsive UI
- Safe-area insets (notch, gesture nav).
- Breakpoints verified at 320, 360, 390, 768 and 1280px; no horizontal overflow; every CTA reachable.
- Focus screen compacts on short phones (≤ 820px tall) so Start focus clears the bottom nav.

### F6 — Data safety
- Automatic encrypted cloud backup (planned; on by default, can opt out).
- Version history of data changes (planned).
- Export/import all data (JSON) — shipped; export includes exams, syllabus, expenses, sessions and timer. v1 backups migrate automatically on import.
- Account-level data deletion request support (GDPR-style) — planned.

### F7 — Battery-friendly design
- OS-native timers only; no background polling or wake locks.
- Respect battery optimization settings.

### F8 — Countdown quality
- Countdown computed from the exam deadline (not from counted ticks).
- Live days / hours / minutes / seconds countdown on Home; compact countdown on exam cards.
- Reminders/notifications for approaching exams — planned (Phase 2).

---

## 6A. Phase 1 differentiation — "Know if you're ready" (shipped in v0.2.0)

### Positioning

> Play Store category leaders (including Poro Study) answer **"how many days left?"**.
> PullOut answers **"how many days left — and am I ready?"**

The wedge is a syllabus-linked readiness loop that works for every student (not only JEE/NEET), keeps the timer at the centre, and stays calm, offline and private.

### D1 — Student-type templates (all students)
- Five tracks: **School & Boards**, **JEE**, **NEET**, **College semester**, **Other / UPSC**.
- Track chips in Onboarding step 1 and in Settings; chosen track drives the template order in the exam picker and the default subject suggestions for new exams.
- Presets: JEE Main 2027, NEET UG 2027, UPSC Prelims 2027, Board Exams 2027, End Semester Exams (no fixed date — enter your own).
- Exam creation sheet: template presets + free-form name and date.

### D2 — Manual syllabus and Readiness Score
- Inside each exam: subjects → chapters. Each chapter has a **name**, optional **weight** (1–100, default 10, used like marks/weightage) and a **status**: `Not started → Learning → Done → Revised → Mock-tested` (tap to cycle).
- **Readiness** = Σ(chapter weight × status factor) ÷ Σ(chapter weight), rounded to a percent. Factors: Not started 0, Learning 0.35, Done 0.75, Revised 0.95, Mock-tested 1.0. Shown per subject and per exam.
- Chapter CRUD with validation (name required; weight 1–100); deleting a subject asks for confirmation when it has chapters.
- PDF / photo OCR import is intentionally deferred to Phase 2; manual entry keeps the data trustworthy.

### D3 — Today's Top 3 and Revision due
- **Today's Top 3** picks up to three chapters from upcoming exams: least-progressed status first (Not started → Learning → Done → Revised), heavier weight first, sooner exam first. Mock-tested chapters drop out.
- **Revision due** resurfaces chapters already studied once but not mock-tested: `Done` chapters get a "Revise" action, `Revised` chapters get a "Mock" action. Works as lightweight spaced revision without a reminder system.
- Empty states explain exactly what to add next (exam → subjects → chapters).

### D4 — Chapter-linked focus sessions
- Focus screen accepts an optional tag: exam → subject → chapter, plus a goal (Learn / Practice / Revise / Mock test).
- Home's Top 3 and Revision due buttons deep-link into Focus with exam, subject, chapter and suggested goal pre-selected.
- A 15 / 25 / 50 min or custom session runs on the deadline-based timer; when it completes it is logged with its tags.
- Completing a session for a `Not started` chapter moves it to `Learning` and the toast says so. Other statuses are never auto-changed (students decide when a chapter is Done / Revised / Mock-tested).
- Home's Recent sessions shows goal · exam · subject · chapter · time.

### D5 — Per-exam expense tracker (optional)
- Each exam has its own expense list: label, amount (₹), category (Exam fee, Books, Coaching, Materials, Other), optional due date.
- **Off by default.** Turning it on reveals the form; hidden by one tap. Hiding keeps the data and the set-up card says how much is saved. Totals by category and total spend per exam.
- The exam list shows spend only when tracking is on; Home never shows money.

### D6 — Dual-metric Home and activity heatmap
- Headline card shows **Readiness ring** (next exam) and **Focused today minutes + day streak** side by side, with Chapters mastered, Revision due and All-time minutes underneath.
- Next-exam countdown, Today's Top 3, quick actions (Start focus / Add exam), Revision due, then a **16-week study heatmap** (5 intensity levels, future days blank), Coming up, and Recent sessions.
- Home greeting reads "Ready when you are." when no name is set.

### D7 — Polish fixed alongside Phase 1
- 360×740 Focus screen: Start focus is reachable and clears the bottom nav (short-viewport compaction; tags panel scrolls above the nav).
- "min today" appears once on Focus (mobile top bar only; the duplicate header pill was removed).
- "Ready, there." replaced by "Ready when you are."
- Exam cards no longer repeat the countdown in both the pill and the meta line; the meta line shows date · subjects · chapters, with readiness bar and Open syllabus affordance.

### Phase 1 acceptance checklist (all passing in v0.2.0)
- [x] Track chooser in onboarding; track stored and editable in Settings.
- [x] Fresh onboarding → Home → add chapter → cycle status → readiness updates (0% → 35% for one Learning chapter).
- [x] Weighted exam readiness matches the formula for mixed statuses and weights.
- [x] Top 3 picks Todo chapters by weight, then Learning; Revision due lists Done then Revised.
- [x] Top 3 → Focus pre-selects exam, subject, chapter and goal; completed session logs tags and advances Not started → Learning.
- [x] Expenses are off by default; add / delete / hide / show keeps data; totals ₹ format (en-IN).
- [x] Heatmap renders 16 × 7 cells and lights active days.
- [x] No horizontal overflow at 320 / 360 / 390 / 768 / 1280.
- [x] v1 state and v1 backup import migrate to v2 (localStorage key `pullout.state.v2`).
- [x] Zero console errors across the flows above.

## 7. Roadmap

| Phase | Scope | Status |
|---|---|---|
| **Phase 1 — Know you're ready** | D1 tracks & templates (school, JEE, NEET, college, other) · D2 manual syllabus + weighted Readiness Score · D3 Today's Top 3 + Revision due · D4 chapter-linked focus sessions with goals · D5 per-exam expenses · D6 dual-metric Home + heatmap | **Shipped in app v0.2.0** |
| **Phase 2 — Less typing, more recall** | PDF / photo syllabus import (OCR) · exam + revision reminders / notifications · mock-test log with score trend · PYQ (previous-year questions) checklist per chapter · shareable progress cards · home-screen widgets · cloud backup & multi-device sync · CSV export | Planned |
| **Phase 3 — Adaptive prep** | AI study plans built from readiness + available hours · adaptive daily targets · predicted score band · community/shared syllabus packs · Premium + AI subscription entitlement (F2) | Planned |

### What we keep from the original
- Discipline tracking (streaks, focus sessions).
- Study timer with plans.
- Exam countdowns.
- Syllabus/homework planning.
- AI-generated plans for every exam (Phase 3, separate paid subscription, clearly separated from Premium).

## 8. Review → feature mapping (traceability)

| Review complaint | Resolved by |
|---|---|
| "It doesn't work from one day after the timer was set" | F1 |
| "The app stuck at the last introduction page", "Can't even finish setting it up" | F3 |
| "HOW MANY STEPS I HAVE TO TAKE?", "THIS APP SHOULD BE STRAIGHT FORWARD" | F3 |
| "how the hell do i add an exam", "it is a preset showing JEE mains i want to add another exam" | F4, D1 |
| Premium works on Android but not Windows; "paid but did not receive the premium package"; "money deducted but not activated" | F2 (planned) |
| "I CAN'T SCOLL after last page", "lower part got cut off", "Continue for free" unreachable | F5, D7 |
| "my all time is deleted" | F6 (export/import shipped; cloud planned) |
| "it damges battery health" | F7 |
| "countdown improve" | F8, D6 |
| Positive: "love this app for discipline", "it's good" | F1, F8, D4, D6 (kept and extended) |

## 9. Non-functional requirements

- **Accessibility:** labeled controls, keyboard operable, visible focus, status changes announced through button labels and toasts, chart-like visuals (readiness ring, heatmap) carry text alternatives, reduced-motion support respected.
- **Performance:** core flows (add exam, add chapter, start timer) respond immediately; no jank on scroll at 320px.
- **Data:** all user data encrypted in transit once sync exists; deletion request honored within legal timelines; backup failure shows a non-blocking notice. Offline-first: localStorage `pullout.state.v2`, JSON export/import.
- **Privacy:** data collection limited to what's needed for backup/sync; expenses never leave the device; users can export or delete at any time.

## 10. Open questions

1. Which sign-in provider for v1 (Google only, or also Apple/email)?
2. Exact price of Lifetime Premium and the AI plan (INR)?
3. Cloud backup provider choice (self-hosted vs third-party)?
4. Scope of "AI plans" in Phase 3 (only parity, or new capabilities)?
5. Which stores to support at launch (Android + web only, or iOS too)?
6. Phase 2 OCR: on-device ML kit vs server-side parsing, and expected accuracy for handwritten syllabi?

## 11. Success metrics

- Timer survives app kill / reload (manual test checklist).
- Premium purchase on one device unlocks all devices (acceptance test, when F2 ships).
- New-user setup completion rate (target > 90% in first session).
- Readiness loop adoption: % of active users with ≥ 5 chapters and ≥ 1 status change in week 1.
- % of focus sessions tagged to an exam/chapter; Top 3 → Focus → session-complete conversion.
- Expense tracker opt-in rate (expected modest; must not hurt activation).
- Support tickets about setup/timers/data loss drop to near zero.
- Small-screen UI check passes at 320px for all primary CTAs.
