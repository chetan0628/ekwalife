-- Up Migration

-- Store a SHA-256 hash of the one-time upload token on the report (never the raw token).
ALTER TABLE animal_reports
  ADD COLUMN upload_token_hash text NULL;

-- Metadata for sanitized images attached to an emergency report.
CREATE TABLE animal_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES animal_reports(id) ON DELETE CASCADE,
  storage_key text NOT NULL UNIQUE,
  mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  size_bytes integer NOT NULL CHECK (size_bytes BETWEEN 1 AND 5242880),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_animal_images_report_id
  ON animal_images (report_id);

-- Down Migration

DROP INDEX IF EXISTS idx_animal_images_report_id;
DROP TABLE IF EXISTS animal_images;
ALTER TABLE animal_reports
  DROP COLUMN IF EXISTS upload_token_hash;
