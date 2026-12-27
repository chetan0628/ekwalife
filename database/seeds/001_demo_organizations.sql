-- Fake demo responder organizations around Bengaluru and Tumakuru.
-- All rows use is_demo = true, "DEMO ..." names, and fake phone "0000000000".

INSERT INTO organizations (
  name,
  type,
  verification_status,
  serves_categories,
  location,
  service_radius_km,
  public_phone,
  is_demo
)
VALUES
  (
    'DEMO Bengaluru Small Animal Clinic',
    'vet_hospital',
    'verified',
    ARRAY['dog_cat', 'bird', 'exotic']::animal_category[],
    ST_SetSRID(ST_MakePoint(77.5946, 12.9716), 4326)::geography,
    30,
    '0000000000',
    true
  ),
  (
    'DEMO Bengaluru Animal Ambulance Unit',
    'animal_ambulance',
    'verified',
    ARRAY['dog_cat', 'livestock', 'unknown']::animal_category[],
    ST_SetSRID(ST_MakePoint(77.6408, 12.9784), 4326)::geography,
    40,
    '0000000000',
    true
  ),
  (
    'DEMO Karnataka Wildlife Rescue Authority',
    'wildlife_authority',
    'verified',
    ARRAY['wildlife']::animal_category[],
    ST_SetSRID(ST_MakePoint(77.5800, 12.9500), 4326)::geography,
    100,
    '0000000000',
    true
  ),
  (
    'DEMO Sahaya Animal Welfare NGO',
    'ngo',
    'verified',
    ARRAY['dog_cat', 'bird', 'wildlife']::animal_category[],
    ST_SetSRID(ST_MakePoint(77.5500, 13.0100), 4326)::geography,
    50,
    '0000000000',
    true
  ),
  (
    'DEMO Tumakuru Veterinary Care Center',
    'vet_hospital',
    'verified',
    ARRAY['dog_cat', 'livestock', 'bird']::animal_category[],
    ST_SetSRID(ST_MakePoint(77.1010, 13.3392), 4326)::geography,
    35,
    '0000000000',
    true
  ),
  (
    'DEMO Tumakuru Independent Rescuer',
    'independent_rescuer',
    'verified',
    ARRAY['dog_cat', 'unknown']::animal_category[],
    ST_SetSRID(ST_MakePoint(77.1150, 13.3450), 4326)::geography,
    20,
    NULL,
    true
  ),
  (
    'DEMO Pending Clinic (Must Stay Hidden)',
    'vet_hospital',
    'pending',
    ARRAY['dog_cat']::animal_category[],
    ST_SetSRID(ST_MakePoint(77.5950, 12.9720), 4326)::geography,
    25,
    '0000000000',
    true
  ),
  (
    'DEMO Suspended Ambulance (Must Stay Hidden)',
    'animal_ambulance',
    'suspended',
    ARRAY['dog_cat', 'livestock']::animal_category[],
    ST_SetSRID(ST_MakePoint(77.1020, 13.3400), 4326)::geography,
    25,
    '0000000000',
    true
  );
