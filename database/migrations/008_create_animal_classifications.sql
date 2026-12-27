-- Up Migration

-- Advisory-only AI analysis results (never blocks reports or dispatch).
CREATE TABLE animal_classifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES animal_reports(id) ON DELETE CASCADE,
  image_id uuid NULL REFERENCES animal_images(id) ON DELETE SET NULL,
  advisory_only boolean NOT NULL DEFAULT true CHECK (advisory_only = true),
  usable boolean NOT NULL,
  quality_reasons text[] NOT NULL DEFAULT '{}',
  species_label text NULL,
  confidence double precision NULL,
  category_guess text NULL,
  model_version text NOT NULL,
  notes text NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_animal_classifications_report_id
  ON animal_classifications (report_id);

-- Down Migration

DROP INDEX IF EXISTS idx_animal_classifications_report_id;
DROP TABLE IF EXISTS animal_classifications;
