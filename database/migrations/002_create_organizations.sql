-- Up Migration

-- Categories of responder organizations.
CREATE TYPE organization_type AS ENUM (
  'vet_hospital',
  'animal_ambulance',
  'ngo',
  'independent_rescuer',
  'wildlife_authority'
);

-- Verification lifecycle; only 'verified' organizations are ever shown publicly or offered cases.
CREATE TYPE verification_status AS ENUM (
  'pending',
  'verified',
  'suspended'
);

-- Verified (and pending/demo) responder organizations.
CREATE TABLE organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 200),
  type organization_type NOT NULL,
  verification_status verification_status NOT NULL DEFAULT 'pending',
  serves_categories animal_category[] NOT NULL CHECK (cardinality(serves_categories) >= 1),
  location geography(Point, 4326) NOT NULL,
  service_radius_km integer NOT NULL CHECK (service_radius_km BETWEEN 1 AND 500),
  public_phone text NULL,
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),

  -- Wildlife authorities handle wildlife ONLY.
  CONSTRAINT chk_wildlife_authority_only_wildlife
    CHECK (type <> 'wildlife_authority' OR serves_categories = ARRAY['wildlife']::animal_category[]),

  -- Only wildlife authorities or NGOs may serve wildlife.
  CONSTRAINT chk_wildlife_only_authorized_types
    CHECK (
      NOT ('wildlife'::animal_category = ANY(serves_categories))
      OR type IN ('wildlife_authority', 'ngo')
    )
);

-- Spatial index for fast ST_DWithin proximity searches.
CREATE INDEX idx_organizations_location
  ON organizations
  USING GIST (location);

-- Down Migration

DROP INDEX IF EXISTS idx_organizations_location;
DROP TABLE IF EXISTS organizations;
DROP TYPE IF EXISTS verification_status;
DROP TYPE IF EXISTS organization_type;
