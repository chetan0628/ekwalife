# Ekwalife — Threat Model

| Threat | Risk | Mitigations Implemented / Planned |
| :--- | :--- | :--- |
| **Spoofed responders** | Fake clinic claims cases or harvests reporter phone numbers | `organizations.verification_status = 'verified'` enforced in DB & state machine; `requireRole` + `requireOrganizationScope`; MFA for orgs. |
| **Report spam / DoS** | Floods DB or exhausts responder attention | `express-rate-limit` (`20 / 15 min` on `POST /reports`, `300 / 15 min` on `/api/v1`), `100kb` JSON limit, strict Zod validation. |
| **Scraping the directory** | Automated harvesting of responder phone numbers | Rate limiting on `GET /directory/nearby`, `limit` capped at `25`, `radius_km` capped at `100`. |
| **Photo abuse / malware / EXIF leaks** | Fake `.jpg` payloads, huge files, or GPS coordinates hidden in EXIF | Magic-byte check (ignoring filename/client MIME), `5 MB` / `3 files` cap, `sharp` re-encoding strips all EXIF, private storage outside web root. |
| **Enumeration of report IDs** | Guessing UUIDs to check if reports exist | Random UUIDv4 (`gen_random_uuid()`), uniform `404` for both missing ID and wrong tracking code. |
| **Replaying tracking codes** | Brute-forcing tracking codes | `POST /api/v1/track` rate-limited (`30 / 15 min`), SHA-256 hashed storage, `crypto.timingSafeEqual` compare. |
| **Data & secret leaks** | Personal phone numbers or DB passwords in logs/responses | Never log `contact_phone`, `description`, coordinates, or tokens; fail-fast config never prints values; `.env` gitignored. |
