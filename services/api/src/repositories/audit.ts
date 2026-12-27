import { Pool } from 'pg';

export interface AuditLogInput {
  actorId: string;
  actorRole: string;
  organizationId: string | null;
  action: string;
  targetType: string;
  targetId: string;
}

export type AuditLogWriter = (entry: AuditLogInput) => Promise<void>;

/**
 * Append-only writer for audit_logs (never stores personal content).
 */
export function createAuditLogWriter(pool: Pool): AuditLogWriter {
  return async (entry: AuditLogInput): Promise<void> => {
    await pool.query(
      `INSERT INTO audit_logs (actor_id, actor_role, organization_id, action, target_type, target_id)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        entry.actorId,
        entry.actorRole,
        entry.organizationId,
        entry.action,
        entry.targetType,
        entry.targetId,
      ],
    );
  };
}
