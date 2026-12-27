-- Up Migration

CREATE TYPE verification_decision AS ENUM (
  'verified',
  'rejected',
  'suspended'
);

-- Audit trail of organization verification checklist decisions.
CREATE TABLE organization_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  document_reference text NOT NULL CHECK (char_length(trim(document_reference)) BETWEEN 1 AND 200),
  contact_verified boolean NOT NULL DEFAULT false,
  site_verified boolean NOT NULL DEFAULT false,
  notes text NULL CHECK (notes IS NULL OR char_length(notes) <= 500),
  decided_by text NOT NULL,
  decided_at timestamptz NOT NULL DEFAULT now(),
  decision verification_decision NOT NULL,

  -- An organization can only be marked 'verified' when all required checklist items are true.
  CONSTRAINT chk_verified_requires_full_checklist
    CHECK (
      decision <> 'verified'
      OR (
        contact_verified = true
        AND site_verified = true
        AND char_length(trim(document_reference)) > 0
      )
    )
);

CREATE INDEX idx_org_verifications_org_id
  ON organization_verifications (organization_id, decided_at DESC);

-- Down Migration

DROP INDEX IF EXISTS idx_org_verifications_org_id;
DROP TABLE IF EXISTS organization_verifications;
DROP TYPE IF EXISTS verification_decision;
