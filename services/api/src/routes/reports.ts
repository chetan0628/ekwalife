import { Router, Request, Response } from 'express';
import { ReportInserter } from '../repositories/reports';
import { AnimalCategory, createReportSchema, getLocationWarnings } from '../schemas/report';

export type OnReportCreatedHook = (report: {
  reportId: string;
  category: AnimalCategory;
  latitude: number;
  longitude: number;
}) => Promise<void>;

/**
 * POST /api/v1/reports
 * Validates an emergency report with Zod, inserts via parameterized SQL,
 * and returns an honest confirmation without personal data or internal errors.
 */
export function createReportsRouter(
  insertReport: ReportInserter,
  onReportCreated?: OnReportCreatedHook,
): Router {
  const router = Router();

  router.post('/reports', async (req: Request, res: Response) => {
    const parsed = createReportSchema.safeParse(req.body);

    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        field: issue.path.length > 0 ? issue.path.join('.') : 'body',
        reason: issue.message,
      }));

      res.status(400).json({
        error: 'Validation failed',
        details,
      });
      return;
    }

    const warnings = getLocationWarnings(parsed.data.latitude, parsed.data.longitude);

    try {
      const created = await insertReport(parsed.data);

      res.status(201).json({
        id: created.id,
        status: created.status,
        message: 'Report received. No responder has been assigned yet.',
        warnings,
        ...(created.upload_token ? { upload_token: created.upload_token } : {}),
        ...(created.tracking_code ? { tracking_code: created.tracking_code } : {}),
      });

      // Fire-and-forget dispatch after 201 is sent so dispatch never delays or fails submission.
      if (onReportCreated) {
        void onReportCreated({
          reportId: created.id,
          category: parsed.data.category,
          latitude: parsed.data.latitude,
          longitude: parsed.data.longitude,
        }).catch(() => {
          console.error('[reports] Post-submit dispatch hook failed');
        });
      }
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : 'UNKNOWN';

      // Never log personal data (contact_phone, description, coordinates).
      console.error('[reports] Failed to save report', { code });

      res.status(503).json({
        error:
          'We could not save your report right now. Please try again shortly, or call a local veterinary hospital or animal helpline directly.',
      });
    }
  });

  return router;
}
