# Ekwalife — Dependency Security Audit Guide

## How to Run an Audit
From the repository root, run:
```powershell
npm audit
```
To inspect only production runtime dependencies (excluding test/lint/build tools):
```powershell
npm audit --omit=dev
```

## Understanding Severity & Scope
- **Critical / High in production `dependencies`** (`express`, `pg`, `zod`, `helmet`, `cors`, `express-rate-limit`, `multer`, `sharp`, `react`, `leaflet`): Prioritize patching promptly because these run on the live server or user browsers.
- **Moderate / Low in `devDependencies`** (`vitest`, `eslint`, `vite`, `tsx`): These only run on developer machines or in CI. Still keep them updated, but they rarely pose an immediate runtime risk to citizens.
- **Never run `npm audit fix --force` blindly:** `--force` can install breaking major versions and silently break `express`, `sharp`, or `vite`. Prefer targeted updates (`npm update <pkg>`) and re-run `npm test`.

## Current Findings
*(Not run in sandbox because network access is disabled; run `npm audit` locally after `npm install` and record any findings here.)*
