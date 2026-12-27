import { Router, Request, Response } from 'express';
import { Pool } from 'pg';
import { z } from 'zod';
import { createAuthMiddleware, requireOrganizationScope, requireRole } from '../middleware/auth';
import { AuditLogWriter } from '../repositories/audit';
import {
  AssignmentState,
  CaseTransitionError,
  ReportStatus,
  transitionCaseOnOfferResponse,
} from '../services/caseLifecycle';

export const PROGRESS_STAGES = [
  'en_route',
  'on_scene',
  'handed_over_to_vet',
  'closed_resolved',
  'closed_unresolved',
] as const;

export type ProgressStage = (typeof PROGRESS_STAGES)[number];

export interface OfferedCaseSummary {
  case_id: string;
  category: string;
  short_description: string;
  approximate_distance_km: number;
  approximate_area: string;
  case_status: ReportStatus;
  offer_state: AssignmentState;
  offered_at: string;
}

export interface ResponderCaseDetail extends OfferedCaseSummary {
  description?: string;
  latitude?: number;
  longitude?: number;
  contact_phone?: string | null;
}

export interface ResponderCaseRepository {
  listOfferedForOrg(organizationId: string): Promise<OfferedCaseSummary[]>;
  getCaseForOrg(caseId: string, organizationId: string): Promise<ResponderCaseDetail | null>;
  respondToOffer(input: {
    caseId: string;
    organizationId: string;
    action: 'accept' | 'decline';
  }): Promise<{ case_id: string; case_status: ReportStatus; offer_state: AssignmentState } | null>;
  updateProgress(input: {
    caseId: string;
    organizationId: string;
    stage: ProgressStage;
    note?: string;
  }): Promise<{ case_id: string; case_status: ReportStatus; stage: ProgressStage } | null>;
}

const uuidSchema = z.string().uuid();
const progressSchema = z
  .object({
    stage: z.enum(PROGRESS_STAGES),
    note: z.string().trim().max(300).optional(),
  })
  .strict();

function truncateDescription(text: string, maxLen = 120): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, maxLen - 3)}...`;
}

/**
 * Parameterized repository for organization-scoped responder case actions.
 * Enforces strict pre-acceptance redaction (no exact coordinates or contact_phone).
 */
export function createResponderCaseRepository(pool: Pool): ResponderCaseRepository {
  return {
    async listOfferedForOrg(organizationId: string): Promise<OfferedCaseSummary[]> {
      const res = await pool.query<{
        case_id: string;
        category: string;
        description: string;
        distance_km: number;
        location_text: string | null;
        case_status: ReportStatus;
        offer_state: AssignmentState;
        offered_at: string;
      }>(
        `SELECT
           rc.id AS case_id,
           ar.category,
           ar.description,
           ROUND((ST_Distance(o.location, ar.location) / 1000.0)::numeric)::float8 AS distance_km,
           ar.location_text,
           rc.status AS case_status,
           ca.state AS offer_state,
           ca.offered_at::text AS offered_at
         FROM case_assignments ca
         JOIN rescue_cases rc ON rc.id = ca.case_id
         JOIN animal_reports ar ON ar.id = rc.report_id
         JOIN organizations o ON o.id = ca.organization_id
         WHERE ca.organization_id = $1
           AND ca.state IN ('offered', 'accepted')
           AND o.verification_status = 'verified'
         ORDER BY ca.offered_at DESC`,
        [organizationId],
      );

      return res.rows.map((r) => ({
        case_id: r.case_id,
        category: r.category,
        short_description: truncateDescription(r.description),
        approximate_distance_km: r.distance_km,
        approximate_area: r.location_text || 'Area not specified',
        case_status: r.case_status,
        offer_state: r.offer_state,
        offered_at: r.offered_at,
      }));
    },

    async getCaseForOrg(caseId: string, organizationId: string): Promise<ResponderCaseDetail | null> {
      const res = await pool.query<{
        case_id: string;
        category: string;
        description: string;
        distance_km: number;
        location_text: string | null;
        latitude: number;
        longitude: number;
        contact_phone: string | null;
        case_status: ReportStatus;
        offer_state: AssignmentState;
        offered_at: string;
      }>(
        `SELECT
           rc.id AS case_id,
           ar.category,
           ar.description,
           ROUND((ST_Distance(o.location, ar.location) / 1000.0)::numeric)::float8 AS distance_km,
           ar.location_text,
           ST_Y(ar.location::geometry)::float8 AS latitude,
           ST_X(ar.location::geometry)::float8 AS longitude,
           ar.contact_phone,
           rc.status AS case_status,
           ca.state AS offer_state,
           ca.offered_at::text AS offered_at
         FROM case_assignments ca
         JOIN rescue_cases rc ON rc.id = ca.case_id
         JOIN animal_reports ar ON ar.id = rc.report_id
         JOIN organizations o ON o.id = ca.organization_id
         WHERE ca.case_id = $1
           AND ca.organization_id = $2
           AND o.verification_status = 'verified'`,
        [caseId, organizationId],
      );

      const r = res.rows[0];
      if (!r) return null;

      const base: ResponderCaseDetail = {
        case_id: r.case_id,
        category: r.category,
        short_description: truncateDescription(r.description),
        approximate_distance_km: r.distance_km,
        approximate_area: r.location_text || 'Area not specified',
        case_status: r.case_status,
        offer_state: r.offer_state,
        offered_at: r.offered_at,
      };

      // Reveal exact location and contact_phone ONLY after this organization accepted.
      if (r.offer_state === 'accepted') {
        base.description = r.description;
        base.latitude = r.latitude;
        base.longitude = r.longitude;
        base.contact_phone = r.contact_phone;
      }

      return base;
    },

    async respondToOffer(input) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const lookup = await client.query<{
          case_status: ReportStatus;
          offer_state: AssignmentState;
          verification_status: 'pending' | 'verified' | 'suspended';
        }>(
          `SELECT
             rc.status AS case_status,
             ca.state AS offer_state,
             o.verification_status
           FROM case_assignments ca
           JOIN rescue_cases rc ON rc.id = ca.case_id
           JOIN organizations o ON o.id = ca.organization_id
           WHERE ca.case_id = $1 AND ca.organization_id = $2
           FOR UPDATE`,
          [input.caseId, input.organizationId],
        );

        const row = lookup.rows[0];
        if (!row) {
          await client.query('ROLLBACK');
          return null;
        }

        const transition = transitionCaseOnOfferResponse({
          caseStatus: row.case_status,
          offerState: row.offer_state,
          organizationVerificationStatus: row.verification_status,
          action: input.action,
        });

        await client.query(
          `UPDATE case_assignments
           SET state = $1, responded_at = now()
           WHERE case_id = $2 AND organization_id = $3 AND state = 'offered'`,
          [transition.nextOfferState, input.caseId, input.organizationId],
        );

        await client.query(
          `UPDATE rescue_cases SET status = $1, updated_at = now() WHERE id = $2`,
          [transition.nextCaseStatus, input.caseId],
        );

        await client.query(
          `INSERT INTO case_events (case_id, event_type, actor_type, note)
           VALUES ($1, $2, 'organization', $3)`,
          [input.caseId, transition.eventType, `Organization ${input.action}ed offer`],
        );

        await client.query('COMMIT');
        return {
          case_id: input.caseId,
          case_status: transition.nextCaseStatus,
          offer_state: transition.nextOfferState,
        };
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },

    async updateProgress(input) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const lookup = await client.query<{ case_status: ReportStatus }>(
          `SELECT rc.status AS case_status
           FROM case_assignments ca
           JOIN rescue_cases rc ON rc.id = ca.case_id
           JOIN organizations o ON o.id = ca.organization_id
           WHERE ca.case_id = $1
             AND ca.organization_id = $2
             AND ca.state = 'accepted'
             AND o.verification_status = 'verified'
           FOR UPDATE`,
          [input.caseId, input.organizationId],
        );

        const row = lookup.rows[0];
        if (!row) {
          await client.query('ROLLBACK');
          return null;
        }

        let nextStatus: ReportStatus = row.case_status;
        if (input.stage === 'closed_resolved') nextStatus = 'resolved';
        if (input.stage === 'closed_unresolved') nextStatus = 'closed';

        await client.query(
          `UPDATE rescue_cases SET status = $1, updated_at = now() WHERE id = $2`,
          [nextStatus, input.caseId],
        );

        await client.query(
          `INSERT INTO case_events (case_id, event_type, actor_type, note)
           VALUES ($1, $2, 'organization', $3)`,
          [input.caseId, input.stage, input.note ?? null],
        );

        await client.query('COMMIT');
        return {
          case_id: input.caseId,
          case_status: nextStatus,
          stage: input.stage,
        };
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
  };
}

/**
 * Organization-scoped responder endpoints (deny by default unless DEV_AUTH_STUB=true in non-prod).
 */
export function createResponderRouter(deps: {
  responderRepo: ResponderCaseRepository;
  auditLog: AuditLogWriter;
  devAuthStub: boolean;
  nodeEnv: string;
}): Router {
  const router = Router();
  const authenticate = createAuthMiddleware({
    devAuthStub: deps.devAuthStub,
    nodeEnv: deps.nodeEnv,
  });
  const responderRoles = requireRole('rescuer', 'ambulance_operator', 'vet_hospital', 'ngo_rep');
  const orgScope = requireOrganizationScope();

  router.get('/responder/cases/offered', authenticate, responderRoles, orgScope, async (req: Request, res: Response) => {
    try {
      const cases = await deps.responderRepo.listOfferedForOrg(req.auth!.organizationId!);
      res.status(200).json({ cases });
    } catch {
      res.status(503).json({ error: 'Responder service is temporarily unavailable.' });
    }
  });

  router.get('/responder/cases/:caseId', authenticate, responderRoles, orgScope, async (req: Request, res: Response) => {
    const parsedId = uuidSchema.safeParse(req.params.caseId);
    if (!parsedId.success) {
      res.status(400).json({ error: 'Invalid caseId.' });
      return;
    }

    try {
      const detail = await deps.responderRepo.getCaseForOrg(parsedId.data, req.auth!.organizationId!);
      if (!detail) {
        res.status(404).json({ error: 'Case not found for your organization.' });
        return;
      }
      res.status(200).json({ case: detail });
    } catch {
      res.status(503).json({ error: 'Responder service is temporarily unavailable.' });
    }
  });

  async function handleOfferAction(
    req: Request,
    res: Response,
    action: 'accept' | 'decline',
  ): Promise<void> {
    const parsedId = uuidSchema.safeParse(req.params.caseId);
    if (!parsedId.success) {
      res.status(400).json({ error: 'Invalid caseId.' });
      return;
    }

    try {
      const updated = await deps.responderRepo.respondToOffer({
        caseId: parsedId.data,
        organizationId: req.auth!.organizationId!,
        action,
      });

      if (!updated) {
        res.status(404).json({ error: 'Case offer not found for your organization.' });
        return;
      }

      await deps.auditLog({
        actorId: req.auth!.actorId,
        actorRole: req.auth!.role,
        organizationId: req.auth!.organizationId,
        action: `case_offer_${action}`,
        targetType: 'rescue_case',
        targetId: parsedId.data,
      });

      res.status(200).json(updated);
    } catch (err) {
      if (err instanceof CaseTransitionError) {
        res.status(409).json({ error: err.message });
        return;
      }
      res.status(503).json({ error: 'Responder service is temporarily unavailable.' });
    }
  }

  router.post(
    '/responder/cases/:caseId/accept',
    authenticate,
    responderRoles,
    orgScope,
    (req, res) => handleOfferAction(req, res, 'accept'),
  );

  router.post(
    '/responder/cases/:caseId/decline',
    authenticate,
    responderRoles,
    orgScope,
    (req, res) => handleOfferAction(req, res, 'decline'),
  );

  router.post(
    '/responder/cases/:caseId/progress',
    authenticate,
    responderRoles,
    orgScope,
    async (req: Request, res: Response) => {
      const parsedId = uuidSchema.safeParse(req.params.caseId);
      if (!parsedId.success) {
        res.status(400).json({ error: 'Invalid caseId.' });
        return;
      }

      const parsedBody = progressSchema.safeParse(req.body);
      if (!parsedBody.success) {
        res.status(400).json({ error: 'Invalid progress stage.' });
        return;
      }

      try {
        const updated = await deps.responderRepo.updateProgress({
          caseId: parsedId.data,
          organizationId: req.auth!.organizationId!,
          stage: parsedBody.data.stage,
          note: parsedBody.data.note,
        });

        if (!updated) {
          res.status(404).json({ error: 'Accepted case not found for your organization.' });
          return;
        }

        await deps.auditLog({
          actorId: req.auth!.actorId,
          actorRole: req.auth!.role,
          organizationId: req.auth!.organizationId,
          action: `case_progress_${parsedBody.data.stage}`,
          targetType: 'rescue_case',
          targetId: parsedId.data,
        });

        res.status(200).json(updated);
      } catch {
        res.status(503).json({ error: 'Responder service is temporarily unavailable.' });
      }
    },
  );

  return router;
}
