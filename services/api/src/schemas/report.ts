import { z } from 'zod';

export const ANIMAL_CATEGORIES = [
  'dog_cat',
  'livestock',
  'bird',
  'wildlife',
  'exotic',
  'unknown',
] as const;

export type AnimalCategory = (typeof ANIMAL_CATEGORIES)[number];

const PHONE_ALLOWED_CHARS_REGEX = /^\+?[\d\s-]+$/;

export const createReportSchema = z
  .object({
    category: z.enum(ANIMAL_CATEGORIES, {
      message: `Category must be one of: ${ANIMAL_CATEGORIES.join(', ')}`,
    }),
    description: z
      .string({ message: 'Description must be text' })
      .trim()
      .min(1, 'Description is required')
      .max(1000, 'Description must be at most 1000 characters'),
    latitude: z
      .number({ message: 'Latitude must be a number' })
      .finite('Latitude must be a finite number')
      .min(-90, 'Latitude must be between -90 and 90')
      .max(90, 'Latitude must be between -90 and 90'),
    longitude: z
      .number({ message: 'Longitude must be a number' })
      .finite('Longitude must be a finite number')
      .min(-180, 'Longitude must be between -180 and 180')
      .max(180, 'Longitude must be between -180 and 180'),
    location_text: z
      .string({ message: 'Location text must be text' })
      .trim()
      .max(200, 'Location text must be at most 200 characters')
      .optional(),
    contact_phone: z
      .string({ message: 'Contact phone must be text' })
      .trim()
      .refine((val) => PHONE_ALLOWED_CHARS_REGEX.test(val), {
        message: 'Contact phone may only contain digits, spaces, hyphens, and an optional leading +',
      })
      .refine(
        (val) => {
          const digits = val.replace(/\D/g, '');
          return digits.length >= 7 && digits.length <= 15;
        },
        {
          message: 'Contact phone must contain between 7 and 15 digits',
        },
      )
      .optional(),
  })
  .strict();

export type CreateReportInput = z.infer<typeof createReportSchema>;

/**
 * Checks whether coordinates fall inside a rough bounding box for India.
 * Returns non-blocking warnings only — never rejects an emergency report.
 */
export function getLocationWarnings(latitude: number, longitude: number): string[] {
  const inIndiaLat = latitude >= 6.0 && latitude <= 37.5;
  const inIndiaLng = longitude >= 68.0 && longitude <= 97.5;

  if (!inIndiaLat || !inIndiaLng) {
    return ['Coordinates appear outside India; report was still accepted.'];
  }

  return [];
}
