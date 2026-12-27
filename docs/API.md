# Ekwalife (Project K) — API Contract

**Base URL (local):** `http://localhost:4000/api/v1`  
**Status:** Starter specification (endpoints will be implemented in Module 1 after Phase 1 is complete).

---

## Endpoints (Planned for Module 1)

### `GET /api/v1/health`

Liveness and database connectivity check.

- **200 OK:** `{ "status": "ok", "service": "ekwalife-api", ... }`

### `POST /api/v1/reports`

Submit a new animal emergency report.

- **Request Body (JSON):**
  - `category`: `"dog_cat" | "livestock" | "bird" | "wildlife" | "exotic" | "unknown"`
  - `description`: string (1–1000 chars)
  - `latitude`: number (`-90` to `90`)
  - `longitude`: number (`-180` to `180`)
  - `location_text`: string (optional)
  - `contact_phone`: string (optional)
- **201 Created:** Returns the created report ID, `status: "submitted"`, any non-blocking location warning, and the message:
  `"Report received. No responder has been assigned yet."`
- **400 Bad Request:** Validation error details (no stack traces).
- **429 Too Many Requests:** Rate limit exceeded.
