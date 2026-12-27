-- Up Migration

-- Enable PostGIS for geographic coordinates and distance queries.
CREATE EXTENSION IF NOT EXISTS postgis;

-- Separate animal categories so wildlife follows a distinct workflow from domestic animals.
CREATE TYPE animal_category AS ENUM (
  'dog_cat',
  'livestock',
  'bird',
  'wildlife',
  'exotic',
  'unknown'
);

-- Lifecycle states for an emergency report.
CREATE TYPE report_status AS ENUM (
  'submitted',
  'under_review',
  'assigned',
  'resolved',
  'closed'
);

-- Core emergency reports table (no auth, images, or extra PII).
CREATE TABLE animal_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category animal_category NOT NULL,
  description text NOT NULL CHECK (char_length(description) BETWEEN 1 AND 1000),
  location geography(Point, 4326) NOT NULL,
  location_text text NULL,
  contact_phone text NULL,
  status report_status NOT NULL DEFAULT 'submitted',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- GIST spatial index so "find nearest vets/NGOs" queries stay fast as reports grow.
CREATE INDEX idx_animal_reports_location
  ON animal_reports
  USING GIST (location);

-- Down Migration

DROP INDEX IF EXISTS idx_animal_reports_location;
DROP TABLE IF EXISTS animal_reports;
DROP TYPE IF EXISTS report_status;
DROP TYPE IF EXISTS animal_category;
