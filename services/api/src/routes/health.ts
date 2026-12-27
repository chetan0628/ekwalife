import { Router, Request, Response } from 'express';

export const healthRouter = Router();

/**
 * GET /api/v1/health
 * Lightweight liveness check used by local developers, tests, and load balancers.
 */
healthRouter.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    service: 'ekwalife-api',
    timestamp: new Date().toISOString(),
  });
});
