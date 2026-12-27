# Ekwalife (Project K) — Security Baseline & Practices

This document defines the mandatory security controls for Ekwalife.

## 1. Input Validation

- Validate **all** external inputs (request body, query parameters, environment variables) using **Zod**.
- Fail closed: reject invalid input with a clean `400 Bad Request` JSON response and never pass unvalidated data to the database.

## 2. Database & SQL Safety

- Use **parameterized SQL queries only** (e.g., `$1, $2` placeholders in `pg`).
- Never concatenate or interpolate user input into SQL strings.

## 3. HTTP & Network Hardening

- **`helmet`:** Sets protective HTTP response headers.
- **CORS allow-list:** Only allow explicitly configured frontend origins (`CORS_ORIGIN`); never use `*` in production.
- **Rate limiting:** Limit requests per IP on public endpoints (especially `POST /api/v1/reports`) to prevent spam and abuse.
- **Request size limits:** Cap JSON body size (e.g., `100kb`) to protect server memory.

## 4. Error Handling & Logging

- Never return internal error messages, database errors, or stack traces to clients.
- Never log personal data (such as `contact_phone`) or secrets (API keys, database passwords).

## 5. Secrets & Privacy

- Store local secrets in `.env` (gitignored) and document required keys in `.env.example` with safe placeholders.
- Validate all required environment variables at startup with Zod (`services/api/src/config.ts`) and fail fast without printing secret values.
- Responders will only see data needed for their assigned case (least privilege).
