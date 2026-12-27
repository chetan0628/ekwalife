# Ekwalife (Project K) — Product Requirements Document (PRD)

## 1. Vision

Ekwalife is an AI-assisted animal rescue coordination platform for India. Citizens report injured or distressed animals with photos and location, and the platform later connects those cases with verified veterinary hospitals, ambulances, NGOs, and rescuers.

## 2. Core User Flow (Phase 1 / Module 1 Scope)

1. **Submit Emergency Report & Optional Photos:** A citizen submits an animal category, description, location (GPS, map pin, or manual coordinates + optional landmark), optional contact phone, and up to 3 optional photos via `apps/web` (`/report`).
2. **Honest Confirmation & Tracking Code:** The system records the report with status `submitted`, returns a one-time `tracking_code` and honest message (_"Report received. No responder has been assigned yet."_).
3. **Verified Directory & Safety Guidance:** `apps/web` (`/find-help`) searches only **verified** nearby responders (`GET /api/v1/directory/nearby`) and displays static first-aid safety rules.
4. **Honest Public Tracking:** `apps/web` (`/track`) checks `POST /api/v1/track` and only reports responder acceptance once a verified organization explicitly accepts.

## 3. Non-Negotiable Product Rules

1. **Graceful degradation:** A user must be able to submit a report even if AI, maps, or any optional service fails.
2. **Honest status:** Never tell a user help is on the way unless a real responder has accepted the case.
3. **AI assists only:** AI never decides whether an animal deserves rescue, and low confidence must never block a report.
4. **Wildlife separation:** Wildlife is a separate category and workflow from domestic animals in the database from day one.
5. **Least privilege & privacy:** Responders only see data needed for their assigned case. No secrets in Git.

## 4. Out of Scope (Until Explicitly Added)

- User / responder authentication
- AI triage service (`services/ai-service`)
- Responder dispatch and matching
- Redis queues and push/SMS notifications
