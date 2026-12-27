# Ekwalife Web Frontend (`apps/web`) — Build Progress

## Part A — Scaffold
- **What was built:** Initialized `@ekwalife/web` in `apps/web/` (registered automatically via root `workspaces: ["apps/*", "services/*"]`) with React 18, TypeScript, Vite, Tailwind CSS, React Router, Vitest + React Testing Library, `/api` dev proxy to `http://localhost:4000`, and `apps/web/.env.example` (`VITE_API_BASE`).
- **Why:** Establishes a fast, mobile-first, PWA-ready React + TypeScript build pipeline without CORS friction during local development.
- **How to test:** `cd apps/web; npm run typecheck` (after `npm install` from repo root).

## Part B — Design System
- **What was built:** `Button`, `Card`, `Field`, `Input`, `Select`, `Textarea`, `Alert`, and `PageShell` using Tailwind CSS with warm green (`#1b5e3a`) primary actions, 48px+ touch targets, and high-contrast borders/text.
- **Why:** Ensures calm, accessible, sunlight-readable controls on mobile phones without heavy UI library bloat.
- **How to test:** Rendered across all routes and exercised in `tests/ReportPage.test.tsx`.

## Part C — Home Page
- **What was built:** `HomePage` (`src/pages/HomePage.tsx`) with mission statement, visible early-development warning, primary "Report an injured animal" CTA, secondary "Find help" CTA, and honest "How it works" section.
- **Why:** Sets clear, honest expectations immediately without implying automatic rescue dispatch.
- **How to test:** Start `npm run dev` in `apps/web` and open `http://localhost:5173/`.

## Part D — Report Page
- **What was built:** `ReportPage` (`src/pages/ReportPage.tsx`), client-side validation (`src/lib/reportValidation.ts`), and `fetch` API client (`src/lib/reportApi.ts`) matching `POST /api/v1/reports`, including wildlife routing hint, live 1000-char counter, browser geolocation + manual coordinate fallback, and `201` / `400` / `503` / network-error states.
- **Why:** Core emergency reporting flow that degrades gracefully if GPS fails and never overpromises responder assignment or logs `contact_phone`.
- **How to test:** Submit valid and invalid reports on `/report` or run `npm test` in `apps/web`.

## Part E — Find Help, Track, and 404 Pages
- **What was built:** `FindHelpPage` (static safety guidance + honest directory notice, zero fabricated numbers), `TrackPage` (placeholder), and `NotFoundPage` (friendly 404), wired in `src/App.tsx`.
- **Why:** Gives citizens safe, honest guidance and clean navigation for every route.
- **How to test:** Visit `/find-help`, `/track`, and `/unknown-route` in the browser.

## Part F — Quality (Tests, ESLint, Prettier)
- **What was built:** `src/test/setup.ts` and `tests/ReportPage.test.tsx` (6 tests covering required fields, live counter + >1000 char limit, coordinate bounds, honest `201` message, `503` retry/helpline message, and manual coordinates when geolocation is denied).
- **Why:** Verifies critical form validation, honesty rules, and fallback behavior automatically.
- **How to test:** `cd apps/web; npm run typecheck; npm test` and from repo root `npm run lint; npm run format:check`.

## Part G — Documentation & Verification Notes
- **What was built:** Created `docs/UI.md`, updated `docs/ARCHITECTURE.md` and `docs/PRD.md`, and completed `docs/PROGRESS.md`.
- **Not verified in sandbox:** `npm install`, `npm run typecheck`, `npm test`, `npm run lint`, `npm run format:check`, and `vite build` were **not** executed here because `npm install` is intentionally left for you to run locally.
- **Commands to run locally (PowerShell):**
  1. Install workspace dependencies from repo root:
     `cd "C:\Projects\ekwalife"; npm install`
  2. Lint & format check from repo root:
     `cd "C:\Projects\ekwalife"; npm run lint; npm run format:check`
     *(If Prettier reports formatting diffs, run `npm run format` once.)*
  3. Typecheck & run web tests:
     `cd "C:\Projects\ekwalife\apps\web"; npm run typecheck; npm test`
  4. End-to-end check (two PowerShell windows, with `ekwalife-postgis` running):
     - Window 1 (API): `cd "C:\Projects\ekwalife\services\api"; npm run dev`
     - Window 2 (Web): `cd "C:\Projects\ekwalife\apps\web"; npm run dev`
     - Open `http://localhost:5173`, submit a report on `/report`, and verify the `201` confirmation and DB row.

---

## Hardening, Map Picker, Offline PWA, i18n & Learning Docs (Parts 1–5)

### Part 1 — Backend Hardening (`services/api`)
- **What was built:** Added `helmet`, strict `cors` allow-list (`CORS_ORIGIN` only, `GET`/`POST`, `Content-Type`), `express-rate-limit` (`20/15m` on `POST /api/v1/reports`, `300/15m` on `/api/v1`, `/health` excluded, `trust proxy` default `false`), `tests/security.test.ts`, and `docs/REVIEW_CHECKLIST_MODULE1.md`. Updated `docs/API.md`, `docs/SECURITY.md`, and `docs/ARCHITECTURE.md`.
- **Why:** Protects the public emergency API from header attacks, unauthorized cross-origin requests, and IP spam while keeping `/health` reliable.
- **How to test:** `cd services/api; npm run typecheck; npm test`

### Part 2 — Map Picker (`apps/web`)
- **What was built:** Lazy-loaded `LocationMapPicker.tsx` (Leaflet + OpenStreetMap, Karnataka default center `[14.5204, 75.7224]`, OSM attribution, two-way sync with `latitude`/`longitude` inputs, `MapErrorBoundary` fallback) and `tests/locationMap.test.ts`.
- **Why:** Lets citizens tap or drag a pin to set accurate coordinates while degrading gracefully if map tiles or GPS fail.
- **How to test:** `cd apps/web; npm test` and test tapping/dragging on `/report`.

### Part 3 — Offline Draft & PWA (`apps/web`)
- **What was built:** `vite-plugin-pwa` manifest + SVG icons (`public/icons/`) caching app shell only, `reportDraft.ts` saving form state (excluding `contact_phone`) to `localStorage` and clearing on `201`, `useOnlineStatus.ts` offline banner, and `tests/offlineDraft.test.tsx`.
- **Why:** Prevents losing emergency details on flaky connections without silently queuing or faking submissions.
- **How to test:** `cd apps/web; npm test` and test offline toggle in browser DevTools.

### Part 4 — English & Kannada UI (`apps/web`)
- **What was built:** Lightweight `I18nContext.tsx` + `en.ts` + `kn.ts` with header language switcher (`localStorage` persisted), API English confirmation preserved alongside Kannada note, `docs/UI.md` marking Kannada strings for native-speaker review, and `tests/i18n.test.tsx`.
- **Why:** Makes the platform accessible in Karnataka with zero extra i18n bundle weight.
- **How to test:** `cd apps/web; npm test` and toggle `EN` / `ಕನ್ನಡ` in the header.

### Part 5 — Beginner's System Guide (`docs/LEARNING.md`)
- **What was built:** Created `docs/LEARNING.md` with folder map, end-to-end report trace, start/stop commands, glossary, and 15 self-check questions with answers.
- **Why:** Gives you a clear reference for every file, concept, and data flow in the project.

### Not Verified in Sandbox
- `npm install`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test`, `npm audit`, `vite build`, migrations (`002`–`005`), and `seed:demo` were **not** executed here.

### Risks & Things the Human Must Review
1. **Dev Auth Stub (`services/api/src/middleware/auth.ts` & `config.ts`):** Verify `DEV_AUTH_STUB=false` in `.env` and that `NODE_ENV=production` + `DEV_AUTH_STUB=true` fails startup. Never deploy with `DEV_AUTH_STUB=true`.
2. **Image Handling (`services/api/src/lib/imageProcessor.ts`, `routes/images.ts`, `storage/imageStorage.ts`):** Verify `private_uploads/` is outside any static folder (and gitignored if you test uploads locally), magic bytes reject fake `.jpg` files, and `sharp` strips EXIF.
3. **Rate Limits & Trust Proxy (`services/api/src/app.ts`):** Confirm `trust proxy` stays `false` locally and is only enabled behind a trusted reverse proxy in production.
4. **Token Handling (`services/api/src/lib/tokens.ts`, `repositories/reports.ts`):** Confirm `upload_token` and `tracking_code` are stored only as SHA-256 hashes and compared with `crypto.timingSafeEqual`.
5. **Kannada Translations (`apps/web/src/i18n/kn.ts`):** Marked "needs native-speaker review" in `docs/UI.md`.

### Exact PowerShell Commands to Run (In Order)
1. **Install all workspace dependencies (root):**
   ```powershell
   cd "C:\Projects\ekwalife"; npm install
   ```
2. **Lint & Prettier format check (root):**
   ```powershell
   cd "C:\Projects\ekwalife"; npm run lint; npm run format:check
   ```
   *(If Prettier reports formatting diffs, run `npm run format` once.)*
3. **Typecheck & test Backend (`services/api`):**
   ```powershell
   cd "C:\Projects\ekwalife\services\api"; npm run typecheck; npm test
   ```
4. **Typecheck & test Frontend (`apps/web`):**
   ```powershell
   cd "C:\Projects\ekwalife\apps\web"; npm run typecheck; npm test
   ```
5. **Start PostgreSQL + PostGIS, run all migrations (`001`–`005`), and seed demo orgs:**
   ```powershell
   cd "C:\Projects\ekwalife"; docker compose -f infrastructure/docker-compose.yml up -d
   cd "C:\Projects\ekwalife\services\api"; npm run migrate:up; npm run seed:demo
   ```
6. **Start API and Web (two PowerShell windows) for end-to-end check:**
   - Window 1 (API): `cd "C:\Projects\ekwalife\services\api"; npm run dev`
   - Window 2 (Web): `cd "C:\Projects\ekwalife\apps\web"; npm run dev`
   - Open `http://localhost:5173`:
     1. Submit a report with a photo on `/report` and save the `id` and `tracking_code`.
     2. Search nearby responders on `/find-help` (verify `DEMO DATA` rows appear and unverified rows are hidden).
     3. Track the report on `/track` using `id` + `tracking_code`.
     4. Inspect rows in DBeaver (`animal_reports`, `animal_images`, `organizations`).

---

## Verification Workflow, Dispatch, Responder/Admin Portals & Advisory AI (Parts 1–6)

### Part 1 — Organization Verification Workflow
- **What was built:** Migration `006_create_organization_verifications.sql`, `schemas/admin.ts`, `repositories/admin.ts`, `routes/admin.ts`, and `tests/adminVerification.test.ts`.
- **Why:** Ensures organizations become `'verified'` only with a complete checklist (`document_reference`, `contact_verified`, `site_verified`) and audit log, and suspended orgs immediately vanish from directory/dispatch.
- **How to test:** `cd services/api; npm test`

### Part 2 — Dispatch Offers & Escalation
- **What was built:** Migration `007_add_dispatch_columns.sql`, `notifications/notifier.ts`, `services/dispatch.ts` (initial offers up to 3 nearest eligible orgs, 10-min expiry, escalation scheduler, `needs_human_review` fallback), and `tests/dispatch.test.ts`.
- **Why:** Coordinates responders without blocking `POST /api/v1/reports` and guarantees no emergency is ever silently dropped.
- **How to test:** `cd services/api; npm test`

### Part 3 — Responder API & Portal
- **What was built:** Extended `routes/responder.ts` with pre-acceptance redaction, post-acceptance detail reveal, and progress stages (`en_route`..`closed_unresolved`), plus `tests/responderPortal.test.ts`, `apps/web/src/pages/ResponderPage.tsx`, `lib/devAuth.ts`, `lib/responderApi.ts`, and `tests/ResponderPage.test.tsx`.
- **Why:** Enforces least-privilege scoping so responders only see exact location/phone after accepting their organization's offer.
- **How to test:** `cd services/api; npm test` and `cd apps/web; npm test`

### Part 4 — Admin Dashboard
- **What was built:** `/admin/cases/attention`, `/admin/audit-logs`, `/admin/metrics` in `services/api`, plus `apps/web/src/pages/AdminPage.tsx`, `lib/adminApi.ts`, and `tests/AdminPage.test.tsx`.
- **Why:** Gives coordinators a single place to verify organizations, handle escalated cases, and inspect non-PII metrics.
- **How to test:** `cd apps/web; npm test`

### Part 5 — Advisory AI Service Skeleton
- **What was built:** `services/ai-service/` (FastAPI `GET /health`, `POST /v1/analyze`, non-ML Laplacian blur/brightness quality check, pluggable `NoModelClassifier` default, `Dockerfile`, `pytest` tests), migration `008_create_animal_classifications.sql`, fire-and-forget `services/api/src/services/aiAdvisory.ts`, and `docs/TRIAGE_RULES_PENDING.md`.
- **Why:** Keeps AI strictly advisory and isolated so AI downtime never blocks reporting or dispatch.
- **How to test:** `cd services/ai-service; pytest`

### Not Verified in Sandbox
- `npm install`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test`, `pytest`, `vite build`, migrations `002`–`008`, and `seed:demo` were **not** executed here.

### Risks & Things the Human Must Review
1. **Dev Auth Stub (`DEV_AUTH_STUB`, `VITE_DEV_AUTH_STUB`):** Must remain `false` in production; enforced in `services/api/src/config.ts`.
2. **In-Process Dispatch Scheduler (`services/api/src/services/dispatch.ts`):** Suitable for single-instance deployment; multi-instance production will need a shared queue or Postgres advisory locks.
3. **Image Handling (`services/api/src/lib/imageProcessor.ts`, `storage/imageStorage.ts`):** Verify `private_uploads/` is outside static folders and gitignored.
4. **Kannada Translations (`apps/web/src/i18n/kn.ts`):** All Kannada strings (including `/responder`) need native-speaker review.
5. **Triage Rules (`docs/TRIAGE_RULES_PENDING.md`):** Do not add urgency scoring until a veterinarian signs off on clinical rules.

### Exact PowerShell Commands to Run (In Order)
1. **Install Node workspace dependencies (root):**
   ```powershell
   cd "C:\Projects\ekwalife"; npm install
   ```
2. **Set up Python venv & test `services/ai-service`:**
   ```powershell
   cd "C:\Projects\ekwalife\services\ai-service"
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   pytest
   ```
3. **Lint & format check (root):**
   ```powershell
   cd "C:\Projects\ekwalife"; npm run lint; npm run format:check
   ```
4. **Typecheck & test API and Web:**
   ```powershell
   cd "C:\Projects\ekwalife\services\api"; npm run typecheck; npm test
   cd "C:\Projects\ekwalife\apps\web"; npm run typecheck; npm test
   ```
5. **Start DB, run all migrations (`001`–`008`), and seed demo orgs:**
   ```powershell
   cd "C:\Projects\ekwalife"; docker compose -f infrastructure/docker-compose.yml up -d
   cd "C:\Projects\ekwalife\services\api"; npm run migrate:up; npm run seed:demo
   ```
6. **Start AI service, API, and Web (three PowerShell windows) for end-to-end test:**
   - Window 1 (AI): `cd "C:\Projects\ekwalife\services\ai-service"; .\.venv\Scripts\Activate.ps1; uvicorn app.main:app --port 8000`
   - Window 2 (API, with `DEV_AUTH_STUB=true` and `AI_SERVICE_URL=http://127.0.0.1:8000` in `.env` for local dev only): `cd "C:\Projects\ekwalife\services\api"; npm run dev`
   - Window 3 (Web, with `VITE_DEV_AUTH_STUB=true` in `apps/web/.env.local` for local dev only): `cd "C:\Projects\ekwalife\apps\web"; npm run dev`
   - Open `http://localhost:5173`: submit a report on `/report`, view the offer in `/responder` (using a verified demo org UUID from DBeaver), accept it, track it on `/track`, and review metrics/audit logs in `/admin`.
