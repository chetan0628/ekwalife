# Ekwalife (Project K)

An AI-assisted animal rescue coordination platform for India.

## Repository Structure

- `apps/web` — React + TypeScript + Vite + Tailwind frontend (user reporting & responder views later)
- `services/api` — Node.js + Express + TypeScript backend API
- `services/ai-service` — Separate Python/FastAPI AI service (not built yet)
- `database` — PostgreSQL + PostGIS schema, migrations, and seed scripts
- `docs` — Architecture overview and decision records
- `infrastructure` — Local Docker Compose and deployment configuration

## Documentation

- [Architecture Overview](docs/ARCHITECTURE.md)
- [Architecture Decision Records](docs/DECISIONS.md)
- [Beginner's System Guide](docs/LEARNING.md)

## Contributing

- **Commit conventions:** Use clear prefixes such as `feat:`, `fix:`, `docs:`, `test:`, or `chore:` (e.g., `feat(api): add nearby verified directory endpoint`).
- **AI-generated code review:** Every AI-generated change must be reviewed manually by a human against [docs/SECURITY.md](docs/SECURITY.md) and [docs/REVIEW_CHECKLIST_MODULE1.md](docs/REVIEW_CHECKLIST_MODULE1.md) before merging.
- **No secrets in Git:** Never commit `.env`, API keys, or real user data.
