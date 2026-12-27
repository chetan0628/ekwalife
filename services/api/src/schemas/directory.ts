import { z } from 'zod';
import { ANIMAL_CATEGORIES } from './report';

export const nearbyDirectoryQuerySchema = z
  .object({
    latitude: z.coerce
      .number({ message: 'Latitude must be a number' })
      .finite('Latitude must be finite')
      .min(-90, 'Latitude must be between -90 and 90')
      .max(90, 'Latitude must be between -90 and 90'),
    longitude: z.coerce
      .number({ message: 'Longitude must be a number' })
      .finite('Longitude must be finite')
      .min(-180, 'Longitude must be between -180 and 180')
      .max(180, 'Longitude must be between -180 and 180'),
    category: z.enum(ANIMAL_CATEGORIES).optional(),
    radius_km: z.coerce
      .number({ message: 'radius_km must be a number' })
      .finite('radius_km must be finite')
      .min(1, 'radius_km must be at least 1')
      .max(100, 'radius_km must be at most 100')
      .default(25),
    limit: z.coerce
      .number({ message: 'limit must be an integer' })
      .int('limit must be an integer')
      .min(1, 'limit must be at least 1')
      .max(25, 'limit must be at most 25')
      .default(10),
  })
  .strict();

export type NearbyDirectoryQuery = z.infer<typeof nearbyDirectoryQuerySchema>;
