import { Router, Request, Response } from 'express';
import { NearbyDirectoryFinder } from '../repositories/directory';
import { nearbyDirectoryQuerySchema } from '../schemas/directory';

export const EMPTY_DIRECTORY_MESSAGE =
  'No verified responders found nearby. Please call a local vet or helpline directly.';

/**
 * GET /api/v1/directory/nearby
 * Public read-only endpoint returning verified nearby responder organizations.
 */
export function createDirectoryRouter(findNearby: NearbyDirectoryFinder): Router {
  const router = Router();

  router.get('/directory/nearby', async (req: Request, res: Response) => {
    const parsed = nearbyDirectoryQuerySchema.safeParse(req.query);

    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        field: issue.path.length > 0 ? issue.path.join('.') : 'query',
        reason: issue.message,
      }));
      res.status(400).json({ error: 'Validation failed', details });
      return;
    }

    try {
      const results = await findNearby(parsed.data);

      res.status(200).json({
        results,
        message: results.length === 0 ? EMPTY_DIRECTORY_MESSAGE : null,
      });
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : 'UNKNOWN';
      console.error('[directory] Failed to query nearby organizations', { code });

      res.status(503).json({
        error:
          'Directory is temporarily unavailable. Please try again shortly, or call a local veterinary hospital or animal helpline directly.',
      });
    }
  });

  return router;
}
