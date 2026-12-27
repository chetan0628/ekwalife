import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { createAuthMiddleware, requireRole } from '../middleware/auth';
import { AdminOrganizationRepository } from '../repositories/admin';
import { AuditLogWriter } from '../repositories/audit';
import { recordVerificationSchema } from '../schemas/admin';

const uuidSchema = z.string().uuid('Invalid organization id');

/**
 * Admin-only endpoints (super_admin, city_coordinator) for organization verification.
 */
export function createAdminRouter(deps: {
  adminOrgRepo: AdminOrganizationRepository;
  auditLog: AuditLogWriter;
  devAuthStub: boolean;
  nodeEnv: string;
}): Router {
  const router = Router();
  const authenticate = createAuthMiddleware({
    devAuthStub: deps.devAuthStub,
    nodeEnv: deps.nodeEnv,
  });
  const adminOnly = requireRole('super_admin', 'city_coordinator');

  router.get('/admin/organizations/pending', authenticate, adminOnly, async (_req: Request, res: Response) => {
    try {
      const organizations = await deps.adminOrgRepo.listPendingOrganizations();
      res.status(200).json({ organizations });
    } catch {
      res.status(503).json({ error: 'Admin service is temporarily unavailable.' });
    }
  });

  router.get('/admin/organizations/:id', authenticate, adminOnly, async (req: Request, res: Response) => {
    const idParsed = uuidSchema.safeParse(req.params.id);
    if (!idParsed.success) {
      res.status(400).json({ error: 'Invalid organization id.' });
      return;
    }

    try {
      const org = await deps.adminOrgRepo.getOrganizationById(idParsed.data);
      if (!org) {
        res.status(404).json({ error: 'Organization not found.' });
        return;
      }
      res.status(200).json({ organization: org });
    } catch {
      res.status(503).json({ error: 'Admin service is temporarily unavailable.' });
    }
  });

  router.post(
    '/admin/organizations/:id/verification',
    authenticate,
    adminOnly,
    async (req: Request, res: Response) => {
      const idParsed = uuidSchema.safeParse(req.params.id);
      if (!idParsed.success) {
        res.status(400).json({ error: 'Invalid organization id.' });
        return;
      }

      const bodyParsed = recordVerificationSchema.safeParse(req.body);
      if (!bodyParsed.success) {
        const details = bodyParsed.error.issues.map((issue) => ({
          field: issue.path.length > 0 ? issue.path.join('.') : 'body',
          reason: issue.message,
        }));
        res.status(400).json({ error: 'Validation failed', details });
        return;
      }

      try {
        const record = await deps.adminOrgRepo.recordVerificationDecision({
          organizationId: idParsed.data,
          decidedBy: req.auth!.actorId,
          data: bodyParsed.data,
        });

        if (!record) {
          res.status(404).json({ error: 'Organization not found.' });
          return;
        }

        await deps.auditLog({
          actorId: req.auth!.actorId,
          actorRole: req.auth!.role,
          organizationId: req.auth!.organizationId,
          action: `organization_verification_${bodyParsed.data.decision}`,
          targetType: 'organization',
          targetId: idParsed.data,
        });

        res.status(201).json({ verification: record });
      } catch {
        res.status(503).json({ error: 'Admin service is temporarily unavailable.' });
      }
    },
  );

  router.get('/admin/cases/attention', authenticate, adminOnly, async (req: Request, res: Response) => {
    const staleMinutes = Math.min(Math.max(Number(req.query.stale_minutes ?? 30) || 30, 1), 1440);
    try {
      const data = await deps.adminOrgRepo.listCasesNeedingAttention(staleMinutes);
      res.status(200).json(data);
    } catch {
      res.status(503).json({ error: 'Admin service is temporarily unavailable.' });
    }
  });

  router.get('/admin/audit-logs', authenticate, adminOnly, async (_req: Request, res: Response) => {
    try {
      const logs = await deps.adminOrgRepo.listAuditLogs(50);
      res.status(200).json({ logs });
    } catch {
      res.status(503).json({ error: 'Admin service is temporarily unavailable.' });
    }
  });

  router.get('/admin/metrics', authenticate, adminOnly, async (_req: Request, res: Response) => {
    try {
      const metrics = await deps.adminOrgRepo.getAggregateMetrics();
      res.status(200).json({ metrics });
    } catch {
      res.status(503).json({ error: 'Admin service is temporarily unavailable.' });
    }
  });

  return router;
}
