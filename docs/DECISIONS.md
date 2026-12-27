# Architecture Decision Records (ADR)

## ADR-001: Initial Monorepo Structure, Stack, and Security Baseline

- **Date:** 2026-12-21
- **Status:** Accepted

### Context

Ekwalife is a long-term emergency-adjacent coordination platform. It must be reliable under partial failures, protect reporter privacy, and keep AI decoupled from core reporting.

### Decision

1. **Monorepo layout:** Separate `apps/web`, `services/api`, `services/ai-service`, `database`, `docs`, and `infrastructure`.
2. **Core stack:**
   - Frontend: React + TypeScript + Vite + Tailwind CSS
   - Backend: Node.js + Express + TypeScript
   - Validation: Zod
   - Database: PostgreSQL + PostGIS (via Docker locally)
   - Testing & Quality: Vitest + Supertest, ESLint + Prettier
3. **Security baseline:**
   - Parameterized SQL only (no string concatenation in queries)
   - Zod validation on all external inputs
   - `helmet`, strict CORS allow-list, and rate limiting on the API
   - No personal data or secrets in logs
   - `.env.example` committed as a template; `.env` gitignored

### Consequences

- Every feature is built in small, independently testable steps.
- `services/ai-service` remains a separate future Python/FastAPI service so AI outages can never break report submission.
