# Ekwalife (Project K) — Security Baseline & Practices

This document defines the mandatory security controls for Ekwalife.

## 1. Input Validation

- Validate **all** external inputs (request body, query parameters, environment variables) using **Zod**.
- Fail closed: reject invalid input with a clean `400 Bad Request` JSON response and never pass unvalidated data to the database.

## 2. Database & SQL Safety

- Use **parameterized SQL queries only** (e.g., `$1, $2` placeholders in `pg`).
- Never concatenate or interpolate user input into SQL strings.

## 3. HTTP & Network Hardening

- **`helmet`:** Sets protective HTTP response headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, hides `X-Powered-By`, etc.).
- **CORS allow-list:** Only allow explicitly configured frontend origin (`CORS_ORIGIN`); never use `*`, and allow only `GET`, `POST`, and `Content-Type`.
- **Rate limiting:** Per-IP limits via `express-rate-limit` (`20 / 15 min` on `POST /api/v1/reports`, `300 / 15 min` on `/api/v1`, `/health` excluded).
- **Trust proxy:** `trust proxy` defaults to `false` locally so clients cannot spoof `X-Forwarded-For`; enable only behind a trusted reverse proxy (AWS ALB, Nginx, Cloudflare).
- **Request size limits:** Cap JSON body size (`100kb`) to protect server memory.

## 4. Error Handling & Logging

- Never return internal error messages, database errors, or stack traces to clients (including on `503` `/health` or `/reports` responses).
- Never echo invalid submitted values in `400` validation responses (return field names and reasons only).
- Never log personal data (such as `contact_phone`, `description`, or coordinates) or secrets (API keys, database passwords, or `DATABASE_URL`).
- Handle database pool `'error'` events safely logging only error codes, not connection details.

## 5. Secrets & Privacy

- Store local secrets in `.env` (gitignored) and document required keys in `.env.example` with safe placeholders.
- Validate all required environment variables at startup with Zod (`services/api/src/config.ts`) and fail fast without printing secret values.
- `DEV_AUTH_STUB=true` is strictly forbidden when `NODE_ENV=production` (enforced by Zod startup validation).
- Upload tokens and tracking codes are stored only as SHA-256 hashes and verified with `crypto.timingSafeEqual`.
- Uploaded images are verified by magic bytes, re-encoded with `sharp` to strip EXIF/GPS metadata, and stored outside any public/static directory.
- Sensitive responder and admin actions (verifications, offer responses, progress stages) are recorded in append-only `audit_logs` without personal content.
- Responders only see data needed for their assigned case: pre-acceptance lists redact exact coordinates and `contact_phone`; only the accepting verified organization sees full details for that case.
- `services/ai-service` runs as a separate advisory-only process with a short timeout; AI failures never block reports or dispatch.
