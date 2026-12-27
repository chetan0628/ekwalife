import { Router, Request, Response } from 'express';

export type DbHealthChecker = () => Promise<boolean>;

/**
 * GET /api/v1/health
 * Reports API liveness and database connectivity without exposing internal error details.
 */
export function createHealthRouter(checkDb: DbHealthChecker): Router {
  const router = Router();

  router.get('/health', async (_req: Request, res: Response) => {
    let isDbUp = false;

    try {
      isDbUp = await checkDb();
    } catch {
      isDbUp = false;
    }

    const statusCode = isDbUp ? 200 : 503;

    res.status(statusCode).json({
      status: isDbUp ? 'ok' : 'degraded',
      database: isDbUp ? 'up' : 'down',
      service: 'ekwalife-api',
      timestamp: new Date().toISOString(),
    });
  });

  return router;
}
