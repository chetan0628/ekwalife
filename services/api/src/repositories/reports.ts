import crypto from 'node:crypto';
import { Pool } from 'pg';
import { generateOneTimeToken, hashToken } from '../lib/tokens';
import { CreateReportInput } from '../schemas/report';

export interface CreatedReportRecord {
  id: string;
  status: string;
  upload_token?: string;
  tracking_code?: string;
}

export type ReportInserter = (input: CreateReportInput) => Promise<CreatedReportRecord>;

const INSERT_REPORT_SQL = `
  INSERT INTO animal_reports (
    category,
    description,
    location,
    location_text,
    contact_phone,
    upload_token_hash,
    tracking_code_hash
  )
  VALUES ($1, $2, ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography, $5, $6, $7, $8)
  RETURNING id, status
`;

function generateTrackingCode(): string {
  return crypto.randomBytes(5).toString('hex').toUpperCase();
}

/**
 * Creates a parameterized SQL inserter for animal_reports.
 * Generates one-time upload_token and tracking_code, storing only SHA-256 hashes in DB.
 */
export function createReportInserter(pool: Pool): ReportInserter {
  return async (input: CreateReportInput): Promise<CreatedReportRecord> => {
    const locationText =
      input.location_text && input.location_text.length > 0 ? input.location_text : null;
    const contactPhone = input.contact_phone ?? null;
    const uploadToken = generateOneTimeToken();
    const uploadTokenHash = hashToken(uploadToken);
    const trackingCode = generateTrackingCode();
    const trackingCodeHash = hashToken(trackingCode);

    const params = [
      input.category,
      input.description,
      input.longitude,
      input.latitude,
      locationText,
      contactPhone,
      uploadTokenHash,
      trackingCodeHash,
    ];

    const result = await pool.query<{ id: string; status: string }>(INSERT_REPORT_SQL, params);
    const row = result.rows[0];

    if (!row) {
      throw new Error('Insert returned no row');
    }

    return {
      id: row.id,
      status: row.status,
      upload_token: uploadToken,
      tracking_code: trackingCode,
    };
  };
}
