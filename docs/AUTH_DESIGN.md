# Ekwalife — Authentication & Session Design

## 1. Roles Overview
- `public` — Anonymous or registered citizen submitting emergency reports and checking their own tracking code.
- `volunteer` — Verified helper assisting with non-critical coordination or community outreach (no access to sensitive responder PII).
- `rescuer` — Individual field rescuer belonging to or operating as an approved organization.
- `ambulance_operator` — Driver/operator for a verified animal ambulance unit.
- `vet_hospital` — Veterinary clinic/hospital staff managing incoming assigned cases.
- `ngo_rep` — NGO coordinator managing offers and rescues for their organization (including wildlife if authorized).
- `city_coordinator` — Regional operations coordinator overseeing verified onboarding and stalled cases.
- `super_admin` — Platform administrator (strictly audited, MFA mandatory).

## 2. Session & MFA Approach
- **Short-lived JWT access tokens** (15 min) + **HttpOnly, Secure, SameSite=Lax refresh cookies** (never stored in `localStorage`).
- **MFA required** for `city_coordinator`, `super_admin`, and any organization account handling wildlife or reporter phone numbers.
- **Organization scoping:** Responder tokens carry `organization_id` claims verified server-side against `organizations.verification_status = 'verified'`.

## 3. Auth Provider Recommendation: Supabase Auth vs Alternatives
- **Recommendation:** **Supabase Auth** (open-source GoTrue, PostgreSQL-native).
  - *Pros:* Free tier / self-hostable, built-in phone OTP (essential for Indian rescuers) & email magic links, TOTP MFA, integrates cleanly with PostgreSQL.
  - *Tradeoffs:* Adds external dependency if hosted; must never bypass backend `requireRole` + `requireOrganizationScope` checks.
- **Alternatives:**
  - *AWS Cognito:* Strong AWS IAM integration, but clunky phone/OTP UX and vendor lock-in.
  - *Auth0:* Great DX, but expensive at scale for an NGO/public-good platform.
  - *Custom password auth:* High security risk (salting, resets, lockouts, MFA); explicitly avoided.
