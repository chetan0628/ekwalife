# Ekwalife (Project K) — Product Requirements Document (PRD)

## 1. Vision

Ekwalife is an AI-assisted animal rescue coordination platform for India. Citizens report injured or distressed animals with photos and location, and the platform later connects those cases with verified veterinary hospitals, ambulances, NGOs, and rescuers.

## 2. Core User Flow (Phase 1 / Module 1 Scope)

1. **Submit Emergency Report:** A citizen submits an animal category, description, location (coordinates + optional text), and optional contact phone.
2. **Honest Confirmation:** The system records the report with status `submitted` and informs the user: _"Report received. No responder has been assigned yet."_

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
