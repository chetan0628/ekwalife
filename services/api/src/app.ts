import express, { Express, Request, Response } from 'express';
import { healthRouter } from './routes/health';

/**
 * Creates the Express application without starting the HTTP server.
 * Keeping this separate allows Supertest to test routes directly in memory.
 */
export function createApp(): Express {
  const app = express();

  // Parse incoming JSON request bodies (limit size to prevent memory abuse).
  app.use(express.json({ limit: '100kb' }));

  // Versioned API routes
  app.use('/api/v1', healthRouter);

  // Fallback 404 handler for unknown routes
  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found' });
  });

  return app;
}
