-- Up Migration

-- Store a SHA-256 hash of the short public tracking code on each report.
ALTER TABLE animal_reports
  ADD COLUMN tracking_code_hash text NULL;

-- Offer/acceptance states for a responder organization on a case.
CREATE TYPE assignment_state AS ENUM (
  'offered',
  'accepted',
  'declined',
  'expired'
);

-- One rescue case per animal report.
CREATE TABLE rescue_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL UNIQUE REFERENCES animal_reports(id) ON DELETE CASCADE,
  status report_status NOT NULL DEFAULT 'submitted',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Offers and acceptances linking a rescue case to a verified organization.
CREATE TABLE case_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES rescue_cases(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  state assignment_state NOT NULL DEFAULT 'offered',
  offered_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz NULL
);

CREATE INDEX idx_case_assignments_case_id ON case_assignments (case_id);
CREATE INDEX idx_case_assignments_org_id ON case_assignments (organization_id);

-- Append-only timeline of case events.
CREATE TABLE case_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES rescue_cases(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  actor_type text NOT NULL,
  note text NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_case_events_case_id ON case_events (case_id);

-- Down Migration

DROP INDEX IF EXISTS idx_case_events_case_id;
DROP TABLE IF EXISTS case_events;
DROP INDEX IF EXISTS idx_case_assignments_org_id;
DROP INDEX IF EXISTS idx_case_assignments_case_id;
DROP TABLE IF EXISTS case_assignments;
DROP TABLE IF EXISTS rescue_cases;
DROP TYPE IF EXISTS assignment_state;
ALTER TABLE animal_reports
  DROP COLUMN IF EXISTS tracking_code_hash;
