-- Up Migration

ALTER TABLE rescue_cases
  ADD COLUMN needs_human_review boolean NOT NULL DEFAULT false,
  ADD COLUMN dispatch_round integer NOT NULL DEFAULT 0;

ALTER TABLE case_assignments
  ADD COLUMN expires_at timestamptz NULL,
  ADD CONSTRAINT uq_case_org_offer UNIQUE (case_id, organization_id);

CREATE INDEX idx_case_assignments_active_expiry
  ON case_assignments (expires_at)
  WHERE state = 'offered';

-- Down Migration

DROP INDEX IF EXISTS idx_case_assignments_active_expiry;
ALTER TABLE case_assignments
  DROP CONSTRAINT IF EXISTS uq_case_org_offer,
  DROP COLUMN IF EXISTS expires_at;
ALTER TABLE rescue_cases
  DROP COLUMN IF EXISTS dispatch_round,
  DROP COLUMN IF EXISTS needs_human_review;
