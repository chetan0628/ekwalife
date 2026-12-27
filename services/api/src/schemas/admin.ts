import { z } from 'zod';

export const VERIFICATION_DECISIONS = ['verified', 'rejected', 'suspended'] as const;

export const recordVerificationSchema = z
  .object({
    document_reference: z
      .string({ message: 'document_reference is required' })
      .trim()
      .min(1, 'document_reference is required')
      .max(200, 'document_reference must be at most 200 characters'),
    contact_verified: z.boolean({ message: 'contact_verified must be a boolean' }),
    site_verified: z.boolean({ message: 'site_verified must be a boolean' }),
    notes: z.string().trim().max(500, 'notes must be at most 500 characters').optional(),
    decision: z.enum(VERIFICATION_DECISIONS, {
      message: 'decision must be verified, rejected, or suspended',
    }),
  })
  .strict()
  .refine(
    (data) => data.decision !== 'verified' || (data.contact_verified && data.site_verified),
    {
      path: ['decision'],
      message: 'Cannot verify organization unless both contact_verified and site_verified are true.',
    },
  );

export type RecordVerificationInput = z.infer<typeof recordVerificationSchema>;
