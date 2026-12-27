import { Pool } from 'pg';
import { ReportStatus } from '../services/caseLifecycle';

export interface TrackingLookupRecord {
  id: string;
  status: ReportStatus;
  tracking_code_hash: string | null;
  last_updated_at: string;
  responder_accepted: boolean;
}

export type TrackingLookup = (reportId: string) => Promise<TrackingLookupRecord | null>;

const LOOKUP_TRACKING_SQL = `
  SELECT
    r.id,
    COALESCE(c.status, r.status) AS status,
    r.tracking_code_hash,
    COALESCE(c.updated_at, r.created_at)::text AS last_updated_at,
    EXISTS (
      SELECT 1
      FROM rescue_cases rc
      JOIN case_assignments ca ON ca.case_id = rc.id
      JOIN organizations o ON o.id = ca.organization_id
      WHERE rc.report_id = r.id
        AND ca.state = 'accepted'
        AND o.verification_status = 'verified'
    ) AS responder_accepted
  FROM animal_reports r
  LEFT JOIN rescue_cases c ON c.report_id = r.id
  WHERE r.id = $1
`;

/**
 * Looks up safe tracking metadata for a report without exposing responder PII or locations.
 */
export function createTrackingLookup(pool: Pool): TrackingLookup {
  return async (reportId: string): Promise<TrackingLookupRecord | null> => {
    const res = await pool.query<TrackingLookupRecord>(LOOKUP_TRACKING_SQL, [reportId]);
    return res.rows[0] ?? null;
  };
}
