import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { safeCompareTokenHash } from '../lib/tokens';
import { TrackingLookup } from '../repositories/tracking';
import { ReportStatus } from '../services/caseLifecycle';

const trackRequestSchema = z
  .object({
    report_id: z.string().uuid('Invalid report_id'),
    tracking_code: z.string().trim().min(4, 'Invalid tracking_code').max(32),
  })
  .strict();

function getHonestStatusText(status: ReportStatus, responderAccepted: boolean): string {
  if (status === 'assigned' && responderAccepted) {
    return 'A verified responder has accepted this case.';
  }
  if (status === 'resolved') {
    return 'This case has been marked resolved.';
  }
  if (status === 'closed') {
    return 'This case is closed.';
  }
  return 'Report received. No responder has accepted this case yet.';
}

/**
 * POST /api/v1/track
 * Public, rate-limited endpoint returning only a safe status summary (never responder PII).
 */
export function createTrackingRouter(lookupTracking: TrackingLookup): Router {
  const router = Router();

  router.post('/track', async (req: Request, res: Response) => {
    const parsed = trackRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        field: issue.path.length > 0 ? issue.path.join('.') : 'body',
        reason: issue.message,
      }));
      res.status(400).json({ error: 'Validation failed', details });
      return;
    }

    try {
      const record = await lookupTracking(parsed.data.report_id);

      if (
        !record ||
        !record.tracking_code_hash ||
        !safeCompareTokenHash(parsed.data.tracking_code.toUpperCase(), record.tracking_code_hash)
      ) {
        // Uniform 404 prevents enumerating valid report UUIDs.
        res.status(404).json({ error: 'Report not found or invalid tracking code.' });
        return;
      }

      const responderAccepted = Boolean(record.responder_accepted);
      res.status(200).json({
        status: record.status,
        summary: getHonestStatusText(record.status, responderAccepted),
        last_updated_at: record.last_updated_at,
        responder_accepted: responderAccepted,
      });
    } catch {
      res.status(503).json({
        error: 'Tracking service is temporarily unavailable. Please try again shortly.',
      });
    }
  });

  return router;
}
