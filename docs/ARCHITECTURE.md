# Ekwalife (Project K) — Architecture Overview

## What We Are Building

Ekwalife helps citizens report injured animals with photos and location, and later connects those reports with verified veterinary hospitals, ambulances, NGOs, and rescuers.

## Monorepo Layout

A **monorepo** keeps related apps and services in one repository so they share documentation, conventions, and version history while remaining separate programs.

| Directory             | Purpose                                                 | Status                                   |
| :-------------------- | :------------------------------------------------------ | :--------------------------------------- |
| `apps/web`            | Frontend web app (React + TypeScript + Vite + Tailwind) | Public pages + `/responder` + `/admin` (dev-stub gated) |
| `services/api`        | Backend REST API (Node.js + Express + TypeScript + Zod) | Reports, Images, Directory, Dispatch, Tracking, Responder, Admin |
| `services/ai-service` | Separate Python/FastAPI service for AI assistance       | Advisory skeleton built (`GET /health`, `POST /v1/analyze`) |
| `database`            | PostgreSQL + PostGIS SQL migrations and schema          | Migrations `001`–`008` + demo seed `001` |
| `docs`                | Architecture docs and decision log                      | Active                                   |
| `infrastructure`      | Docker Compose for local PostGIS and supporting infra   | Scaffold pending                         |

## Non-Negotiable Product Rules

1. **Graceful degradation:** A user must be able to submit a report even if AI, maps, or any optional service fails.
2. **Honest status:** Never tell a user help is on the way unless a real responder has accepted the case.
3. **AI assists only:** AI never decides whether an animal deserves rescue, and low confidence must never block a report.
4. **Wildlife separation:** Wildlife is a separate category and workflow from domestic animals in the database from day one.
5. **Least privilege & privacy:** Responders only see data needed for their assigned case. No secrets in Git.

## Out of Scope (Until Explicitly Added)

- Authentication / login
- AI service implementation
- Dispatch & matching engine
- Redis / caching queues
- Push/SMS notifications
