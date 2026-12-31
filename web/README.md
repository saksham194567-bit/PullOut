# PullOut — showcase website

Marketing / showcase site for the PullOut app, written in plain HTML, CSS and JavaScript (no framework, no build step required).
Content follows `PullOut_PRD.md` (v1.1 — differentiation D1–D7, features F1–F8, pricing, NFRs) and the live app in `../pullout-app` (v0.2.0, Phase 1).

## Run

```powershell
cd C:\Users\saksh\os\web
npm install      # only needed once — installs Vite as a dev server
npm run dev      # http://localhost:5180
```

Or serve the folder with anything else (`python -m http.server 5180`, Live Server, Netlify drop, …). `npm run build` outputs a static `dist/`.

## Files

| File | Purpose |
|---|---|
| `index.html` | All sections + inline SVG icon sprite + phone mockups |
| `styles.css` | Obsidian/emerald design tokens, layout, phone frames, Phase 1 readiness visuals, responsive rules |
| `app.js` | Menu, scroll reveal, scroll-spy nav, live countdowns, 5-tab tour, focus-timer demo |
| `assets/icon.svg` | Favicon / app icon |

## Sections

1. **Hero** — “Days left, and ready.” with a live ticking phone showing the v0.2.0 Home (Readiness + focus, countdown, Today's Top 3, revision due)
2. **Stats strip** — 5 student tracks · 3 Top 3 picks · 16-week heatmap · 320px
3. **The readiness loop** (`#readiness`, new in v0.2.0) — 4-step loop band + six D1–D6 cards: track templates, weighted Readiness Score, Today's Top 3, chapter-linked focus with goals, revision due, optional per-exam expenses
4. **Why PullOut** (`#why`) — review → fix cards mapped to F1–F8 (PRD §7), with F2 labelled Planned and what is kept from the original app
5. **Features** (`#features`) — bento grid of F1–F8, each tagged Live or Planned
6. **Inside the app** (`#app`) — interactive tour: Home / Focus / Exams / Syllabus / Settings, with a working 15/25/50-min deadline timer tagged to a chapter and goal
7. **Pricing** (`#pricing`) — Free (live v0.2.0 features), Lifetime Premium (Planned · Phase 3, ₹99 indicative), AI Study Plans (Planned · Phase 3)
8. **FAQ** (`#faq`) — availability, Readiness formula, timer persistence, custom exams & tracks, expense privacy, cross-device Premium, data, battery, small screens, what's planned next
9. **CTA + footer**

## Live vs planned (kept truthful)

- **Live in v0.2.0:** three-step skippable onboarding with tracks, exam templates, manual syllabus with weights and statuses, weighted Readiness Score, Today's Top 3, revision due, chapter-linked focus timer with goals, optional per-exam expenses, heatmap, JSON export/import, phone + desktop web.
- **Planned · Phase 2:** PDF/photo syllabus import (OCR), reminders, mock-test log, PYQ checklist, share cards, widgets, encrypted cloud backup, CSV export. Mentioned only with a Planned label.
- **Planned · Phase 3:** AI study plans, adaptive targets, predicted score bands, accounts + cross-device Premium entitlement. Never shown as on sale.

## Linking to the app

Every “Open PullOut” button points to `http://localhost:5173/` (the dev server of `../pullout-app`).
Override it at runtime with `?app=https://your-app-url` or change the `data-app-link` hrefs in `index.html`.

## Deployment

Both sites deploy to **GitHub Pages** on every push to `main` through [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml):

- **Showcase:** <https://saksham194567-bit.github.io/PullOut/>
- **App:** <https://saksham194567-bit.github.io/PullOut/app/>

The workflow builds `pullout-app` with `--base=/PullOut/app/`, builds `web` with `--base=/PullOut/`, points the showcase's **Open PullOut** buttons at the deployed app, copies the app build into `web/dist/app`, and publishes `web/dist` with `actions/deploy-pages`. No secrets are needed — it uses the workflow's `GITHUB_TOKEN`.

The showcase is still served locally on port 5180 and the app on 5173; use `?app=` to override the app link at runtime.

## Notes

- Live countdown dates use the same presets as the app (`JEE Main 2027 → 2027-01-24`, `Board Exams 2027 → 2027-02-15`, `End Semester Exams → 2027-04-20`). Update `data-date` / `data-compact` in `index.html` when presets change.
- The phone screens are static, realistic sample data matching the v0.2.0 test seed (JEE Main 2027 at 48% readiness, ₹27,350 tracked spend; 9 chapters across 3 exams).
- Hosting is static: deploy the folder to any static host. Fonts load from Google Fonts (Poppins + Inter) with system fallbacks.
- Accessibility: skip link, semantic landmarks, labelled controls, keyboard-operable tabs (arrow keys / Home / End), visible focus, `prefers-reduced-motion` support.
