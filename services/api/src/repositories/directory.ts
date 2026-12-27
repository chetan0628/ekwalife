import { Pool } from 'pg';
import { NearbyDirectoryQuery } from '../schemas/directory';
import { AnimalCategory } from '../schemas/report';

export interface NearbyOrganization {
  id: string;
  name: string;
  type: string;
  distance_km: number;
  serves_categories: AnimalCategory[];
  public_phone: string | null;
  is_demo: boolean;
}

export type NearbyDirectoryFinder = (query: NearbyDirectoryQuery) => Promise<NearbyOrganization[]>;

const FIND_NEARBY_ORGS_SQL = `
  SELECT
    id,
    name,
    type,
    ROUND((ST_Distance(location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography) / 1000.0)::numeric, 2)::float8 AS distance_km,
    serves_categories,
    public_phone,
    is_demo
  FROM organizations
  WHERE verification_status = 'verified'
    AND ($3::boolean = true OR is_demo = false)
    AND ST_DWithin(location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, $4 * 1000.0)
    AND ($5::animal_category IS NULL OR $5::animal_category = ANY(serves_categories))
    AND ($5::animal_category IS DISTINCT FROM 'wildlife'::animal_category OR type IN ('wildlife_authority', 'ngo'))
  ORDER BY ST_Distance(location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography) ASC
  LIMIT $6
`;

/**
 * Queries verified nearby organizations using PostGIS ST_DWithin.
 * Hides demo rows when includeDemo is false (NODE_ENV === 'production').
 */
export function createNearbyDirectoryFinder(
  pool: Pool,
  options: { includeDemo: boolean },
): NearbyDirectoryFinder {
  return async (query: NearbyDirectoryQuery): Promise<NearbyOrganization[]> => {
    const params = [
      query.longitude,
      query.latitude,
      options.includeDemo,
      query.radius_km,
      query.category ?? null,
      query.limit,
    ];

    const result = await pool.query<NearbyOrganization>(FIND_NEARBY_ORGS_SQL, params);
    return result.rows;
  };
}
