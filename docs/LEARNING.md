# Ekwalife (Project K) — Beginner's Guide to How the System Works

Welcome! This guide explains every part of Ekwalife in plain language so you can trace how data flows from a citizen's phone all the way into PostgreSQL.

---

## 1. Plain-Language Map of Folders & Important Files

| Path | What It Is |
| :--- | :--- |
| `AGENTS.md` | Project constitution: product rules, fixed stack, and security rules. |
| `package.json` | Root npm workspace config + shared `lint`, `format`, and `format:check` scripts. |
| `tsconfig.base.json` | Shared TypeScript compiler settings (`strict: true`). |
| `eslint.config.mjs` / `.prettierrc` | Code quality (ESLint) and formatting (Prettier) rules for the whole repo. |
| `.env.example` | Safe template of environment variables (copy to `.env` locally; never commit `.env`). |
| `infrastructure/docker-compose.yml` | Runs PostgreSQL 16 + PostGIS 3.4 locally inside a Docker container (`ekwalife-postgis`). |
| `database/migrations/001_create_animal_reports.sql` | SQL migration creating `postgis`, enums (`animal_category`, `report_status`), `animal_reports` table, and GIST spatial index. |
| `services/api/src/config.ts` | Validates `process.env` with Zod (`parseConfig`, `loadConfig`) and exits if anything is missing/invalid. |
| `services/api/src/db.ts` | Creates the PostgreSQL connection pool (`createDbPool`) and health check (`checkDatabaseHealth`). |
| `services/api/src/schemas/report.ts` | Strict Zod schema (`createReportSchema`) and non-blocking India bounding-box warning (`getLocationWarnings`). |
| `services/api/src/repositories/reports.ts` | Parameterized SQL insert (`createReportInserter`) storing PostGIS `ST_MakePoint(longitude, latitude)`. |
| `services/api/src/routes/health.ts` & `routes/reports.ts` | Express route handlers for `GET /api/v1/health` and `POST /api/v1/reports`. |
| `services/api/src/app.ts` & `server.ts` | Wires `helmet`, CORS, rate limits, routes, error handlers, and graceful shutdown (`SIGINT`/`SIGTERM`). |
| `apps/web/vite.config.ts` | Vite dev server (`/api` proxy to `:4000`) + `vite-plugin-pwa` app-shell caching. |
| `apps/web/src/i18n/` | Lightweight English (`en.ts`) and Kannada (`kn.ts`) translations + `I18nContext.tsx`. |
| `apps/web/src/components/LocationMapPicker.tsx` | Lazy-loaded Leaflet + OpenStreetMap pin picker synced with `latitude`/`longitude`. |
| `apps/web/src/lib/reportValidation.ts` & `reportDraft.ts` | Client-side validation and offline-safe `localStorage` drafts (without `contact_phone`). |
| `apps/web/src/lib/reportApi.ts` | Sends `fetch` `POST /api/v1/reports` and translates HTTP responses (`201`, `400`, `503`, network error). |
| `apps/web/src/pages/` | Screens: `HomePage`, `ReportPage`, `FindHelpPage`, `TrackPage`, `NotFoundPage`. |

---

## 2. Full Journey of One Report (Tap "Submit" → Row in PostgreSQL)

1. **User fills the form** in `ReportPage` (`apps/web/src/pages/ReportPage.tsx`). As they type, `useEffect` calls `saveReportDraft(values)` (`src/lib/reportDraft.ts`), saving everything *except* `contact_phone` to `localStorage`.
2. **User taps Submit**, triggering `handleSubmit(event)` in `ReportPage.tsx`.
3. **Client-side validation:** `validateReportForm(values)` (`src/lib/reportValidation.ts`) trims strings, checks category, description (`1..1000`), coordinates (`-90..90`, `-180..180`), and optional phone (`7..15` digits). If invalid, `setFieldErrors(errors)` highlights the fields and stops—no network call is made.
4. **Network request:** `submitEmergencyReport(payload)` (`src/lib/reportApi.ts`) calls `fetch('/api/v1/reports', { method: 'POST', ... })`. In local dev, Vite (`apps/web/vite.config.ts`) proxies `/api` to `http://localhost:4000`.
5. **Security middleware (`services/api/src/app.ts`):**
   - `helmet()` adds protective HTTP headers.
   - `cors(...)` checks the `Origin` header against `config.CORS_ORIGIN`.
   - `express.json({ limit: '100kb' })` parses the JSON body safely.
   - `apiLimiter` (300/15m) and `reportsLimiter` (20/15m) check the caller's IP via `express-rate-limit`.
6. **Route validation (`services/api/src/routes/reports.ts`):** `createReportsRouter` runs `createReportSchema.safeParse(req.body)`. Unknown fields or invalid values return `400` with `{ field, reason }` only.
7. **Soft geographic check:** `getLocationWarnings(latitude, longitude)` checks if the point is roughly inside India; if not, it adds a non-blocking warning.
8. **Parameterized SQL insert (`services/api/src/repositories/reports.ts`):** `createReportInserter(pool)` runs `pool.query(INSERT_REPORT_SQL, params)` using `$1..$6` placeholders and `ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography` (`longitude` first, `latitude` second).
9. **Database storage:** PostgreSQL enforces table constraints (`CHECK`, `ENUM`, `NOT NULL`), generates `id` (`gen_random_uuid()`), sets `status = 'submitted'`, and returns `{ id, status }`.
10. **Honest response:** `routes/reports.ts` replies `201` with `{ id, status: "submitted", message: "Report received. No responder has been assigned yet.", warnings, upload_token, tracking_code }`.
11. **Optional photo upload:** If the user attached photos, `ReportPage.tsx` calls `uploadReportImages()` (`POST /api/v1/reports/:id/images`) with `x-upload-token`. `routes/images.ts` checks magic bytes, re-encodes with `sharp` (stripping EXIF/GPS), writes to `LocalDiskImageStorage`, and inserts into `animal_images`. If upload fails, the report remains saved.
12. **Directory & Tracking:** Citizens can search verified nearby organizations on `FindHelpPage.tsx` (`GET /api/v1/directory/nearby`) or check case status on `TrackPage.tsx` (`POST /api/v1/track`).
13. **Dispatch & Escalation (`services/api/src/services/dispatch.ts`):** After `201` is sent, `DispatchService.dispatchInitialOffers()` creates a `rescue_cases` row and offers it to up to 3 nearest verified eligible organizations (`10 min` TTL). `startDispatchScheduler()` periodically expires overdue offers and escalates, or flags `needs_human_review = true` if exhausted.
14. **Responder Portal & Admin (`ResponderPage.tsx`, `AdminPage.tsx`):** Verified responders view redacted offers, accept (revealing exact location & phone for that case only), and post progress updates. Coordinators verify pending organizations and review escalated cases.
15. **Optional Advisory AI (`services/ai-service/app/main.py`):** If `AI_SERVICE_URL` is configured, `requestAdvisoryAnalysis()` sends uploaded images with a 2.5s timeout and saves advisory quality/species hints to `animal_classifications` without ever blocking reports or dispatch.
16. **UI confirmation:** `ReportPage.tsx` calls `clearReportDraft()`, resets the form, and displays the `id`, `tracking_code` (with a save warning), and exact API message.

---

## 3. How to Start and Stop Everything

- **Start database:** `docker compose -f infrastructure/docker-compose.yml up -d`
- **Stop database:** `docker compose -f infrastructure/docker-compose.yml stop`
- **Start API:** `cd services/api; npm run dev` (stop with `Ctrl+C`)
- **Start Web UI:** `cd apps/web; npm run dev` (stop with `Ctrl+C`)

---

## 4. Glossary

- **API (Application Programming Interface):** A structured menu of URLs and data formats that lets the frontend talk to the backend.
- **Request:** A message sent from a client (browser or `curl`) to a server (e.g., `POST /api/v1/reports` with JSON).
- **Middleware:** A pipeline of functions that inspect or transform every HTTP request before it reaches your route handler.
- **Validation:** Checking incoming data against strict rules (types, ranges, lengths) before using or saving it.
- **Migration:** A numbered, reversible script that updates the database's tables and indexes over time.
- **Pool (Connection Pool):** A small set of reusable open database connections shared across requests for speed.
- **Rate limit:** A cap on how many requests one IP address can send in a time window (prevents spam/overload).
- **CORS (Cross-Origin Resource Sharing):** A browser security rule controlling which website origins are allowed to call your API.
- **PWA (Progressive Web App):** A website with a manifest and service worker so it can be installed on a phone's home screen and load its shell offline.
- **i18n (Internationalization):** Designing the UI so all text comes from translation files (here English and Kannada) instead of being hardcoded.

---

## 5. 15 Self-Check Questions

1. **Why do we use `createApp(deps)` separately from `server.ts`?**  
   So Supertest tests can run against Express in memory without opening a real port or requiring a live PostgreSQL database.
2. **Why is `.env` never committed to Git?**  
   It holds real passwords/secrets that would stay in Git history forever; `.env.example` documents the keys safely.
3. **What happens if `DATABASE_URL` is missing when `services/api` starts?**  
   `loadConfig()` in `config.ts` fails fast, prints only the invalid variable name (no values), and exits with code `1`.
4. **Why does `ST_MakePoint` take `(longitude, latitude)` instead of `(latitude, longitude)`?**  
   PostGIS follows mathematical `(X, Y)` order—longitude is east–west (`X`) and latitude is north–south (`Y`).
5. **Why do we validate in both Zod and PostgreSQL (`CHECK`, `ENUM`)?**  
   Zod gives friendly `400` field errors at the API edge; PostgreSQL constraints act as a final safety net against bugs or direct SQL writes.
6. **How do parameterized queries (`$1, $2`) stop SQL injection?**  
   PostgreSQL treats parameter values strictly as data, never as executable SQL commands.
7. **Why does `POST /api/v1/reports` return `"No responder has been assigned yet."`?**  
   Honesty rule: never imply help is on the way until a real responder actually accepts the case.
8. **What happens if coordinates fall outside India's bounding box?**  
   The report is still accepted (`201`) with a non-blocking `warnings` entry—we never block an emergency over a soft check.
9. **Why is `trust proxy` turned OFF by default in `app.ts`?**  
   Locally, a client could fake `X-Forwarded-For` headers to bypass per-IP rate limits; only turn it on behind a real trusted reverse proxy.
10. **Why is `/api/v1/health` excluded from the whole-API rate limiter?**  
    So monitoring tools and load balancers checking health never get blocked with `429`.
11. **What happens if browser geolocation is denied on `/report`?**  
    The user sees a friendly notice and can type `latitude` and `longitude` manually or tap the map.
12. **Why is `contact_phone` excluded from `localStorage` drafts?**  
    To minimize personal data stored on shared or public devices.
13. **What does the PWA service worker cache, and what does it NOT cache?**  
    It caches static app-shell files (`js`, `css`, `html`, `svg`), and never caches or silently queues `/api` requests.
14. **Why do we show the API's English message alongside the Kannada translation on `201`?**  
    So we never alter or misrepresent the authoritative backend confirmation string by guessing.
15. **What should `GET /api/v1/health` return if PostgreSQL is stopped?**  
    HTTP `503` with `{ status: "degraded", database: "down", ... }` and zero internal error details or stack traces.
16. **Why does `organizations` have a `CHECK` constraint for `wildlife_authority`?**  
    To enforce in the database itself that wildlife authorities only handle `wildlife`, and `wildlife` is only served by `wildlife_authority` or `ngo`.
17. **Why do we hide `is_demo = true` rows when `NODE_ENV=production`?**  
    So fake test clinics/phones (`0000000000`) can never be shown to real citizens in production.
18. **Why do we verify image magic bytes instead of checking `file.originalname`?**  
    Anyone can rename `malware.exe` to `photo.jpg`; magic bytes inspect the actual binary file header.
19. **Why do we re-encode every uploaded image with `sharp`?**  
    It strips EXIF metadata (which often contains the reporter's exact GPS coordinates) and drops any hidden trailing bytes.
20. **Why are `upload_token` and `tracking_code` stored as SHA-256 hashes?**  
    If the database is ever read or leaked, attackers still cannot reconstruct the raw tokens.
21. **Why does `POST /api/v1/track` return the same `404` for a missing `report_id` and a wrong `tracking_code`?**  
    To prevent attackers from enumerating which UUIDs exist in the database.
22. **When does a report's status change to `'assigned'`?**  
    ONLY when an organization with `verification_status = 'verified'` explicitly accepts an offer.
23. **Why does `requireRole` / `createAuthMiddleware` deny by default?**  
    Fail-closed security: if auth is misconfigured or disabled, private endpoints stay locked (`401`).
24. **Why is `DEV_AUTH_STUB=true` blocked in `NODE_ENV=production`?**  
    Because trusting `x-dev-*` headers in production would let any caller impersonate any responder.
25. **Why does `audit_logs` avoid storing personal content?**  
    Audit logs track *who* did *what* (`actor_id`, `action`, `target_id`) for accountability without duplicating sensitive citizen data.
26. **Why can't an organization be marked `verified` if `site_verified` is `false`?**  
    Both Zod (`recordVerificationSchema`) and PostgreSQL (`chk_verified_requires_full_checklist`) enforce that all checklist items must be `true` before verification.
27. **Why does `DispatchService` run *after* `POST /api/v1/reports` sends `201`?**  
    So dispatch delays or failures can never block or slow down saving an emergency report.
28. **What happens when all dispatch rounds expire or no eligible organization exists?**  
    The case is flagged `needs_human_review = true` with a `case_events` entry for a city coordinator—it is never silently dropped.
29. **Why does `ConsoleNotificationAdapter` log only `caseId` and `organizationId`?**  
    To follow the no-PII logging rule until FCM/SMS adapters are plugged in.
30. **What is the trade-off of the in-process escalation scheduler vs Redis/BullMQ?**  
    Zero extra infrastructure for single-instance deployment, while DB state (`expires_at`, `dispatch_round`) keeps restarts safe; multi-instance scaling will later use a shared queue or advisory locks.
31. **What does `GET /api/v1/responder/cases/offered` hide before acceptance?**  
    Exact `latitude`, `longitude`, and `contact_phone`—responders see only category, short description, approximate distance, and approximate area.
32. **How are time to first acceptance and time to resolution measured in `/admin/metrics`?**  
    Separately: acceptance measures `ca.responded_at - rc.created_at` for accepted offers, while resolution measures `rc.updated_at - rc.created_at` for `resolved` cases.
33. **How does `services/ai-service` check image blur without ML?**  
    By computing the variance of a 3x3 Laplacian filter on the grayscale image.
34. **Why is clinical urgency triage NOT implemented yet?**  
    Because triage rules must be authored and approved by licensed veterinarians (see `docs/TRIAGE_RULES_PENDING.md`).
35. **What happens if `services/ai-service` is down or times out?**  
    `requestAdvisoryAnalysis()` catches the error/timeout and returns `null`; report submission, photo storage, and dispatch continue unaffected.
