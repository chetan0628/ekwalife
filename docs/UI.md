# Ekwalife (Project K) — Web UI Architecture & Honesty Rules

**Location:** `apps/web`  
**Stack:** React 18 + TypeScript + Vite + Tailwind CSS + React Router

---

## 1. Pages & Routes

| Route | Component | Purpose |
| :--- | :--- | :--- |
| `/` | `HomePage` | Mission statement, early-development notice, primary "Report an injured animal" CTA, "Find help" link, and honest "How it works" summary. |
| `/report` | `ReportPage` | Core emergency reporting form with GPS geolocation + manual coordinate fallback, live validation, and honest API status feedback. |
| `/find-help` | `FindHelpPage` | Location + category search against `GET /api/v1/directory/nearby` (verified orgs only, `DEMO DATA` badge on demo rows) + static safety guidance. |
| `/track` | `TrackPage` | Public tracking form (`report_id` + `tracking_code`) calling `POST /api/v1/track` with honest status summary. |
| `/responder` | `ResponderPage` | Organization-scoped offers list, accept/decline, and progress buttons (dev-login gated by `VITE_DEV_AUTH_STUB=true`). |
| `/admin` | `AdminPage` | Admin dashboard for pending org verification checklist, escalated/stale cases, audit logs, and non-PII metrics (dev-stub gated). |
| `*` | `NotFoundPage` | Friendly 404 page with navigation back to Home or Report. |

---

## 2. Reusable Design System (`src/components/`)

- `PageShell` — Sticky mobile-first header, navigation bar, and honest footer.
- `ui/Button` — 48px+ touch targets with `primary` (warm green `#1b5e3a`), `secondary`, and `ghost` variants.
- `ui/Card` — High-contrast white surface with clear borders.
- `ui/Field`, `ui/Input`, `ui/Select`, `ui/Textarea` — Accessible form controls with visible labels, hints, and `role="alert"` error messages.
- `ui/Alert` — High-contrast status banners (`info`, `success`, `warning`, `error`).

---

## 3. How the Report Form Maps to `POST /api/v1/reports`

| Form Field | API JSON Key | Client & Server Rules |
| :--- | :--- | :--- |
| Animal category | `category` | Required enum: `dog_cat`, `livestock`, `bird`, `wildlife`, `exotic`, `unknown`. |
| Description | `description` | Required, trimmed, 1–1000 characters (not whitespace-only), live counter shown. |
| Latitude | `latitude` | Required number (`-90` to `90`). Filled by GPS or manual input. |
| Longitude | `longitude` | Required number (`-180` to `180`). Filled by GPS or manual input. |
| Landmark / address | `location_text` | Optional, trimmed, max 200 characters. |
| Contact phone | `contact_phone` | Optional, trimmed, 7–15 digits (`+`, spaces, hyphens allowed). Never stored in `localStorage` or logged. |

---

## 4. Honesty & Reliability Rules in the UI

1. **No false dispatch promises:** Success (`201`) renders the exact backend message: `"Report received. No responder has been assigned yet."` When Kannada is active, a translated line is shown *beside* the English API message rather than replacing it.
2. **Early-stage notice:** Home page and footer state clearly that Ekwalife is in early development and users should also contact a local vet or animal helpline directly.
3. **Graceful degradation:** If browser geolocation or OpenStreetMap tiles fail, manual `latitude`/`longitude` inputs remain immediately usable (`MapErrorBoundary` + `tileerror` handler).
4. **Offline-safe drafts (no phone stored):** In-progress form fields (`category`, `description`, `latitude`, `longitude`, `location_text`) are saved in `localStorage` and cleared on `201` success. `contact_phone` is **never** saved in `localStorage`. When offline, a clear banner states: `"You are offline. Your report cannot be sent yet."`
5. **Wildlife separation:** Selecting `wildlife` displays a clear hint that wild animals follow a separate workflow routed to authorized wildlife responders.
6. **No invented help data:** `FindHelpPage` never displays placeholder or fabricated hospital names or phone numbers.

---

## 5. Map Picker, PWA & Internationalization (i18n)

- **Map Picker (`src/components/LocationMapPicker.tsx`):** Lazy-loaded Leaflet + OpenStreetMap picker centered on Karnataka (`[14.5204, 75.7224]`), synced two-way with `latitude`/`longitude` inputs using named `{ latitude, longitude }` mapping helpers.
- **PWA (`vite-plugin-pwa`):** Manifest + SVG icons (`public/icons/`) + service worker caching only static app-shell assets (`**/*.{js,css,html,ico,svg}`), never `/api` calls.
- **i18n (`src/i18n/`):** Lightweight React Context (`en.ts`, `kn.ts`) persisting `'en' | 'kn'` in `localStorage`.
  - **Kannada Translation Status:** **Every Kannada string in `apps/web/src/i18n/kn.ts` needs native-speaker review** before production release.
