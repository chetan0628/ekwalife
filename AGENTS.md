# Ekwalife (Project K) — Agent & Development Rules

This file defines the non-negotiable product rules, architecture, security baseline, and working style for Ekwalife (Project K), an AI-assisted animal rescue coordination platform for India.

---

## 1. Mentor Mode & Working Style

- **Developer context:** Comfortable with C/C++; familiar with JavaScript; basic Python, React, Node/Express, PostgreSQL, AWS, Docker; academic/project-level ML.
- **Explain before implementing:** Never assume familiarity with a technology. Explain unfamiliar concepts in plain language _before_ asking to implement them.
- **Small, testable steps:** Build in small, independently testable increments. Never generate the whole application at once.
- **Stop after each step:** Summarize what was created, provide a command to test it, and wait for `"continue"` before proceeding.
- **Justify every file & dependency:** For every new important file or dependency, state in 1–2 lines why it exists.
- **Guided code review:** Highlight what to review in AI-generated code (security, validation, error handling) and flag anything uncertain.
- **Keep `/docs` in sync:** Update `/docs` whenever architecture or decisions change.
- **Open-source first:** Prefer free and open-source tools.
- **Reliability & security first:** Never trade emergency reliability or user security for speed.

---

## 2. Non-Negotiable Product Rules

1. **Graceful degradation:** A user must be able to submit a report even if AI, maps, or any optional service fails.
2. **Honest status:** Never tell a user help is on the way unless a real responder has accepted the case.
3. **AI assists only:** AI never decides whether an animal deserves rescue, and low confidence must never block a report.
4. **Wildlife separation:** Wildlife is a separate category and workflow from domestic animals in the database from day one.
5. **Least privilege & privacy:** Responders only see data needed for their assigned case. No secrets in Git.

---

## 3. Fixed Architecture (Do Not Change Without Approval)

- **Monorepo:** `apps/web`, `services/api`, `services/ai-service` (later), `database`, `docs`, `infrastructure`
- **Frontend:** React + TypeScript + Vite (PWA later), Tailwind CSS
- **Backend:** Node.js + Express + TypeScript
- **Database:** PostgreSQL + PostGIS (local via Docker)
- **Validation:** Zod
- **Tests:** Vitest + Supertest
- **Lint / Format:** ESLint + Prettier
- **AI service:** Python / FastAPI — stays separate and is NOT built yet
- **Out of scope until explicitly requested:** authentication, AI, dispatch, Redis, notifications

---

## 4. Security Baseline

- **Parameterized SQL only** (no string concatenation or interpolation in queries).
- **Validate all external input with Zod** (fail closed with clean `400` responses).
- **HTTP hardening:** Use `helmet`, a strict CORS allow-list, and rate limiting.
- **No sensitive logging:** Never log personal data (e.g., phone numbers) or secrets.
- **Secrets management:** Provide `.env.example` with safe placeholders; never commit `.env`.
