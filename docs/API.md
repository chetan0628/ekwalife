# Ekwalife (Project K) — API Contract

**Base URL (local):** `http://localhost:4000/api/v1`  
**Status:** Active (Module 1: `GET /health` and `POST /reports` implemented)

---

## Endpoints

### `GET /api/v1/health`

Liveness and database connectivity check.

- **200 OK:** `{ "status": "ok", "database": "up", "service": "ekwalife-api", "timestamp": "..." }`
- **503 Service Unavailable:** `{ "status": "degraded", "database": "down", "service": "ekwalife-api", "timestamp": "..." }`

### `POST /api/v1/reports`

Submit a new animal emergency report. Unknown fields are rejected.

- **Request Body (JSON):**
  - `category` (required): `"dog_cat" | "livestock" | "bird" | "wildlife" | "exotic" | "unknown"`
  - `description` (required): string (trimmed, 1–1000 chars, not whitespace-only)
  - `latitude` (required): number (`-90` to `90`)
  - `longitude` (required): number (`-180` to `180`)
  - `location_text` (optional): string (trimmed, max 200 chars)
  - `contact_phone` (optional): string (trimmed, 7–15 digits with optional leading `+`, spaces, or hyphens)
- **201 Created:**
  ```json
  {
    "id": "uuid",
    "status": "submitted",
    "message": "Report received. No responder has been assigned yet.",
    "warnings": [],
    "upload_token": "one-time-token",
    "tracking_code": "A1B2C3D4E5"
  }
  ```
  *(If coordinates fall outside India's rough bounding box, the report is still accepted and `warnings` includes a non-blocking notice. Personal data such as `contact_phone` is never returned.)*
- **400 Bad Request:** `{ "error": "Validation failed", "details": [{ "field": "...", "reason": "..." }] }` (no submitted values or stack traces).
- **429 Too Many Requests:** `{ "error": "Too many requests..." }` when per-IP limit (20 reports / 15 min, or 300 API requests / 15 min) is exceeded.
- **503 Service Unavailable:** Generic retry + local helpline message when the database is unreachable.

### `POST /api/v1/reports/:id/images`

Attach up to 3 JPEG/PNG/WebP photos (max 5 MB each) to an existing report.

- **Headers:** `x-upload-token: <upload_token>` (one-time token returned by `POST /api/v1/reports`)
- **Body:** `multipart/form-data` field `images`
- **201 Created:** `{ "uploaded": 1, "images": [{ "id": "...", "mime_type": "image/jpeg", "size_bytes": 12345 }] }`
- **400 / 403 / 429 / 503:** Image upload failure never rolls back the already-saved report.

### `GET /api/v1/directory/nearby`

Public read-only search for **verified** nearby responder organizations.

- **Query:** `latitude`, `longitude`, `category?`, `radius_km?` (1–100, default 25), `limit?` (1–25, default 10)
- **200 OK:** `{ "results": [...], "message": null | "No verified responders found nearby. Please call a local vet or helpline directly." }`

### `POST /api/v1/track`

Public, rate-limited case status check using `{ "report_id": "uuid", "tracking_code": "..." }`.

- **200 OK:** `{ "status": "submitted", "summary": "...", "last_updated_at": "...", "responder_accepted": false }` (never returns responder PII or locations).
- **404 Not Found:** Uniform message for missing ID or wrong tracking code.

### Responder Endpoints (DEV-ONLY Auth Stub)

Disabled by default (`401` unless `DEV_AUTH_STUB=true` and `NODE_ENV !== 'production'`):
- `GET /api/v1/responder/cases/offered` — Pre-acceptance summary only (no exact location or `contact_phone`).
- `GET /api/v1/responder/cases/:caseId` — Reveals exact coordinates and `contact_phone` ONLY if accepted by caller's org.
- `POST /api/v1/responder/cases/:caseId/accept`
- `POST /api/v1/responder/cases/:caseId/decline`
- `POST /api/v1/responder/cases/:caseId/progress` — Updates progress (`en_route`, `on_scene`, `handed_over_to_vet`, `closed_resolved`, `closed_unresolved`).

### Admin Endpoints (DEV-ONLY Auth Stub, `super_admin` / `city_coordinator`)

- `GET /api/v1/admin/organizations/pending`
- `GET /api/v1/admin/organizations/:id`
- `POST /api/v1/admin/organizations/:id/verification` — Records checklist (`document_reference`, `contact_verified`, `site_verified`, `decision`).
- `GET /api/v1/admin/cases/attention` — Cases needing human review & stale unaccepted cases.
- `GET /api/v1/admin/audit-logs` — Recent append-only audit log entries.
- `GET /api/v1/admin/metrics` — Aggregate non-PII metrics.

### Advisory AI Service (`services/ai-service`, separate process)

- `GET /health`
- `POST /v1/analyze` — Advisory image quality check (`usable`, `reasons`) + optional species guess (`null` when no model loaded).
