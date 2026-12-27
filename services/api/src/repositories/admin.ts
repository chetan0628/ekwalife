import { Pool } from 'pg';
import { RecordVerificationInput } from '../schemas/admin';

export interface OrganizationAdminSummary {
  id: string;
  name: string;
  type: string;
  verification_status: 'pending' | 'verified' | 'suspended';
  serves_categories: string[];
  service_radius_km: number;
  is_demo: boolean;
  created_at: string;
}

export interface VerificationDecisionRecord {
  id: string;
  organization_id: string;
  decision: 'verified' | 'rejected' | 'suspended';
  decided_at: string;
}

export interface AdminCaseAttentionItem {
  case_id: string;
  category: string;
  status: string;
  dispatch_round: number;
  needs_human_review: boolean;
  created_at: string;
}

export interface AuditLogRow {
  id: string;
  actor_id: string;
  actor_role: string;
  organization_id: string | null;
  action: string;
  target_type: string;
  target_id: string;
  created_at: string;
}

export interface AdminAggregateMetrics {
  total_reports: number;
  accepted_cases: number;
  acceptance_rate: number;
  avg_minutes_to_first_acceptance: number | null;
  avg_minutes_to_resolution: number | null;
  unresolved_cases: number;
}

export interface AdminOrganizationRepository {
  listPendingOrganizations(): Promise<OrganizationAdminSummary[]>;
  getOrganizationById(id: string): Promise<OrganizationAdminSummary | null>;
  recordVerificationDecision(input: {
    organizationId: string;
    decidedBy: string;
    data: RecordVerificationInput;
  }): Promise<VerificationDecisionRecord | null>;
  listCasesNeedingAttention(staleMinutes: number): Promise<{
    needsHumanReview: AdminCaseAttentionItem[];
    staleUnaccepted: AdminCaseAttentionItem[];
  }>;
  listAuditLogs(limit: number): Promise<AuditLogRow[]>;
  getAggregateMetrics(): Promise<AdminAggregateMetrics>;
}

/**
 * Parameterized repository for admin organization verification workflow.
 */
export function createAdminOrganizationRepository(pool: Pool): AdminOrganizationRepository {
  return {
    async listPendingOrganizations(): Promise<OrganizationAdminSummary[]> {
      const res = await pool.query<OrganizationAdminSummary>(
        `SELECT id, name, type, verification_status, serves_categories, service_radius_km, is_demo, created_at::text
         FROM organizations
         WHERE verification_status = 'pending'
         ORDER BY created_at ASC`,
      );
      return res.rows;
    },

    async getOrganizationById(id: string): Promise<OrganizationAdminSummary | null> {
      const res = await pool.query<OrganizationAdminSummary>(
        `SELECT id, name, type, verification_status, serves_categories, service_radius_km, is_demo, created_at::text
         FROM organizations
         WHERE id = $1`,
        [id],
      );
      return res.rows[0] ?? null;
    },

    async recordVerificationDecision({ organizationId, decidedBy, data }) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        const orgCheck = await client.query<{ id: string }>(
          'SELECT id FROM organizations WHERE id = $1 FOR UPDATE',
          [organizationId],
        );
        if (!orgCheck.rows[0]) {
          await client.query('ROLLBACK');
          return null;
        }

        const insertRes = await client.query<VerificationDecisionRecord>(
          `INSERT INTO organization_verifications (
             organization_id, document_reference, contact_verified, site_verified, notes, decided_by, decision
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING id, organization_id, decision, decided_at::text`,
          [
            organizationId,
            data.document_reference,
            data.contact_verified,
            data.site_verified,
            data.notes ?? null,
            decidedBy,
            data.decision,
          ],
        );

        const nextStatus = data.decision === 'verified' ? 'verified' : 'suspended';
        await client.query(
          'UPDATE organizations SET verification_status = $1 WHERE id = $2',
          [nextStatus, organizationId],
        );

        await client.query('COMMIT');
        return insertRes.rows[0] ?? null;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },

    async listCasesNeedingAttention(staleMinutes: number) {
      const reviewRes = await pool.query<AdminCaseAttentionItem>(
        `SELECT rc.id AS case_id, ar.category, rc.status, rc.dispatch_round, rc.needs_human_review, rc.created_at::text
         FROM rescue_cases rc
         JOIN animal_reports ar ON ar.id = rc.report_id
         WHERE rc.needs_human_review = true
           AND rc.status IN ('submitted', 'under_review')
         ORDER BY rc.created_at ASC
         LIMIT 50`,
      );

      const staleRes = await pool.query<AdminCaseAttentionItem>(
        `SELECT rc.id AS case_id, ar.category, rc.status, rc.dispatch_round, rc.needs_human_review, rc.created_at::text
         FROM rescue_cases rc
         JOIN animal_reports ar ON ar.id = rc.report_id
         WHERE rc.status IN ('submitted', 'under_review')
           AND rc.created_at <= now() - ($1::integer * interval '1 minute')
         ORDER BY rc.created_at ASC
         LIMIT 50`,
        [staleMinutes],
      );

      return {
        needsHumanReview: reviewRes.rows,
        staleUnaccepted: staleRes.rows,
      };
    },

    async listAuditLogs(limit: number): Promise<AuditLogRow[]> {
      const res = await pool.query<AuditLogRow>(
        `SELECT id, actor_id, actor_role, organization_id, action, target_type, target_id, created_at::text
         FROM audit_logs
         ORDER BY created_at DESC
         LIMIT $1`,
        [limit],
      );
      return res.rows;
    },

    async getAggregateMetrics(): Promise<AdminAggregateMetrics> {
      const res = await pool.query<{
        total_reports: string;
        accepted_cases: string;
        avg_first_accept_mins: number | null;
        avg_resolution_mins: number | null;
        unresolved_cases: string;
      }>(
        `SELECT
           (SELECT COUNT(*)::text FROM animal_reports) AS total_reports,
           (SELECT COUNT(DISTINCT case_id)::text FROM case_assignments WHERE state = 'accepted') AS accepted_cases,
           (
             SELECT ROUND(AVG(EXTRACT(EPOCH FROM (ca.responded_at - rc.created_at)) / 60.0)::numeric, 2)::float8
             FROM rescue_cases rc
             JOIN case_assignments ca ON ca.case_id = rc.id AND ca.state = 'accepted'
             WHERE ca.responded_at IS NOT NULL
           ) AS avg_first_accept_mins,
           (
             SELECT ROUND(AVG(EXTRACT(EPOCH FROM (rc.updated_at - rc.created_at)) / 60.0)::numeric, 2)::float8
             FROM rescue_cases rc
             WHERE rc.status = 'resolved'
           ) AS avg_resolution_mins,
           (SELECT COUNT(*)::text FROM animal_reports WHERE status IN ('submitted', 'under_review', 'assigned')) AS unresolved_cases`,
      );

      const row = res.rows[0];
      const totalReports = Number(row?.total_reports ?? 0);
      const acceptedCases = Number(row?.accepted_cases ?? 0);
      return {
        total_reports: totalReports,
        accepted_cases: acceptedCases,
        acceptance_rate:
          totalReports > 0 ? Number((acceptedCases / totalReports).toFixed(2)) : 0,
        avg_minutes_to_first_acceptance: row?.avg_first_accept_mins ?? null,
        avg_minutes_to_resolution: row?.avg_resolution_mins ?? null,
        unresolved_cases: Number(row?.unresolved_cases ?? 0),
      };
    },
  };
}
