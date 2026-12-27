# Module 1 — Manual Security & Reliability Review Checklist

This checklist verifies `services/api` and `database/migrations/001_create_animal_reports.sql` against Ekwalife's security baseline (`docs/SECURITY.md`) and product rules (`AGENTS.md`).

| Area | Check Item | File(s) Reviewed | Result | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Validation** | All env vars validated at startup with Zod; fail fast on invalid config | `services/api/src/config.ts` | **PASS** | `envSchema` validates `NODE_ENV`, `API_PORT`, `CORS_ORIGIN`, `DATABASE_URL`; `loadConfig` exits with code `1` on failure. |
| **Validation** | All report inputs validated with strict Zod schema (unknown fields rejected) | `services/api/src/schemas/report.ts`, `services/api/src/routes/reports.ts` | **PASS** | `createReportSchema` uses `.strict()`, trims strings, checks `1..1000` description, `-90..90` / `-180..180` coords, and 7–15 digit phone. |
| **Validation** | Soft India bounding-box check never blocks an emergency | `services/api/src/schemas/report.ts` | **PASS** | `getLocationWarnings()` adds a non-blocking warning string and still returns `201`. |
| **SQL Safety** | Parameterized SQL only (zero string concatenation) | `services/api/src/repositories/reports.ts` | **PASS** | `INSERT_REPORT_SQL` uses `$1..$6` placeholders with a separate `params` array. |
| **SQL Safety** | PostGIS `ST_MakePoint` receives `(longitude, latitude)` in correct order | `services/api/src/repositories/reports.ts` | **PASS** | `$3` = `input.longitude`, `$4` = `input.latitude`; verified in `tests/reports.test.ts`. |
| **Error Handling** | `400` responses return field names and reasons only (no echoed input values) | `services/api/src/routes/reports.ts` | **PASS** | Maps `parsed.error.issues` to `{ field, reason }` without echoing `req.body`. |
| **Error Handling** | `503` and `500` responses never leak stack traces, SQL, or connection strings | `services/api/src/routes/health.ts`, `services/api/src/routes/reports.ts`, `services/api/src/app.ts` | **PASS** | Returns generic safe messages with helpline guidance; tested in `health.test.ts` and `reports.test.ts`. |
| **Logging** | Never log `contact_phone`, `description`, coordinates, or secrets | `services/api/src/config.ts`, `services/api/src/db.ts`, `services/api/src/routes/reports.ts` | **PASS** | `config.ts` logs only invalid key names; `db.ts` and `reports.ts` log only `err.code`. |
| **Secrets** | `.env` is gitignored; `.env.example` has placeholders only | `.gitignore`, `.env.example` | **PASS** | `.env` is in `.gitignore`; `.env.example` uses `change_me_local_only`. |
| **CORS** | Strict allow-list from `CORS_ORIGIN`, no wildcard, `GET`/`POST` + `Content-Type` only | `services/api/src/app.ts`, `services/api/src/config.ts` | **PASS** | `config.ts` rejects `"*"`; `app.ts` checks exact origin match and restricts methods/headers. |
| **Rate Limits** | `POST /api/v1/reports` (20 / 15 min) and API (300 / 15 min), `/health` excluded, `trust proxy` documented | `services/api/src/app.ts` | **PASS** | `apiLimiter` skips `/health`; `reportsLimiter` caps `POST /api/v1/reports`; `trust proxy` defaults to `false`. |
