import cors from 'cors';
import express, { Express, NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { AdminOrganizationRepository } from './repositories/admin';
import { AuditLogWriter } from './repositories/audit';
import { ImageRepository } from './repositories/images';
import { NearbyDirectoryFinder } from './repositories/directory';
import { ReportInserter } from './repositories/reports';
import { TrackingLookup } from './repositories/tracking';
import { createAdminRouter } from './routes/admin';
import { createDirectoryRouter } from './routes/directory';
import { createHealthRouter, DbHealthChecker } from './routes/health';
import { createImagesRouter, ImageProcessor, OnImagesUploadedHook } from './routes/images';
import { createReportsRouter, OnReportCreatedHook } from './routes/reports';
import { createResponderRouter, ResponderCaseRepository } from './routes/responder';
import { createTrackingRouter } from './routes/tracking';
import { ImageStorage, LocalDiskImageStorage } from './storage/imageStorage';

export interface RateLimitOptions {
  apiMax?: number;
  apiWindowMs?: number;
  reportsMax?: number;
  reportsWindowMs?: number;
  imagesMax?: number;
  imagesWindowMs?: number;
  trackMax?: number;
  trackWindowMs?: number;
}

export interface AppDependencies {
  checkDb: DbHealthChecker;
  insertReport: ReportInserter;
  onReportCreated?: OnReportCreatedHook;
  findNearbyOrganizations?: NearbyDirectoryFinder;
  lookupTracking?: TrackingLookup;
  responderRepo?: ResponderCaseRepository;
  adminOrgRepo?: AdminOrganizationRepository;
  auditLog?: AuditLogWriter;
  devAuthStub?: boolean;
  nodeEnv?: string;
  imageRepo?: ImageRepository;
  imageStorage?: ImageStorage;
  processImage?: ImageProcessor;
  onImagesUploaded?: OnImagesUploadedHook;
  corsOrigin?: string;
  trustProxy?: boolean;
  rateLimits?: RateLimitOptions;
}

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

const RATE_LIMIT_MESSAGE = {
  error:
    'Too many requests. Please wait a few minutes before trying again, or call a local veterinary hospital or animal helpline directly.',
};

/**
 * Creates the Express application without starting the HTTP server.
 * Accepting dependencies and rate-limit options lets tests run fast without a real DB.
 */
export function createApp(deps: AppDependencies): Express {
  const app = express();

  // Default OFF so clients cannot spoof X-Forwarded-For locally.
  // Enable only when running behind a trusted reverse proxy (e.g., AWS ALB or Nginx).
  app.set('trust proxy', deps.trustProxy ?? false);

  // Set protective HTTP security headers.
  app.use(helmet());

  // Strict CORS allow-list (single configured origin, no wildcard).
  const allowedOrigin = deps.corsOrigin ?? 'http://localhost:5173';
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || origin === allowedOrigin) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      methods: ['GET', 'POST'],
      allowedHeaders: ['Content-Type'],
    }),
  );

  // Parse incoming JSON request bodies (limit size to prevent memory abuse).
  app.use(express.json({ limit: '100kb' }));

  // Whole-API rate limit (300 req / 15 min per IP), excluding /health.
  const apiLimiter = rateLimit({
    windowMs: deps.rateLimits?.apiWindowMs ?? FIFTEEN_MINUTES_MS,
    limit: deps.rateLimits?.apiMax ?? 300,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: (req) => req.path === '/health' || req.path === '/api/v1/health',
    message: RATE_LIMIT_MESSAGE,
  });

  // Stricter rate limit on report creation (20 req / 15 min per IP).
  const reportsLimiter = rateLimit({
    windowMs: deps.rateLimits?.reportsWindowMs ?? FIFTEEN_MINUTES_MS,
    limit: deps.rateLimits?.reportsMax ?? 20,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: RATE_LIMIT_MESSAGE,
  });

  // Stricter rate limit on report image uploads (10 req / 15 min per IP).
  const imagesLimiter = rateLimit({
    windowMs: deps.rateLimits?.imagesWindowMs ?? FIFTEEN_MINUTES_MS,
    limit: deps.rateLimits?.imagesMax ?? 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: RATE_LIMIT_MESSAGE,
  });

  const defaultImageRepo: ImageRepository = deps.imageRepo ?? {
    findReportTokenHash: async () => null,
    countImagesForReport: async () => 0,
    insertImages: async () => [],
  };

  // Rate limit public tracking lookups (30 req / 15 min per IP).
  const trackLimiter = rateLimit({
    windowMs: deps.rateLimits?.trackWindowMs ?? FIFTEEN_MINUTES_MS,
    limit: deps.rateLimits?.trackMax ?? 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: RATE_LIMIT_MESSAGE,
  });

  app.use('/api/v1', apiLimiter);
  app.use('/api/v1', createHealthRouter(deps.checkDb));
  app.use('/api/v1', createDirectoryRouter(deps.findNearbyOrganizations ?? (async () => [])));
  app.use('/api/v1/track', trackLimiter);
  app.use('/api/v1', createTrackingRouter(deps.lookupTracking ?? (async () => null)));
  app.use(
    '/api/v1',
    createAdminRouter({
      adminOrgRepo: deps.adminOrgRepo ?? {
        listPendingOrganizations: async () => [],
        getOrganizationById: async () => null,
        recordVerificationDecision: async () => null,
        listCasesNeedingAttention: async () => ({ needsHumanReview: [], staleUnaccepted: [] }),
        listAuditLogs: async () => [],
        getAggregateMetrics: async () => ({
          total_reports: 0,
          accepted_cases: 0,
          acceptance_rate: 0,
          avg_minutes_to_first_acceptance: null,
          avg_minutes_to_resolution: null,
          unresolved_cases: 0,
        }),
      },
      auditLog: deps.auditLog ?? (async () => {}),
      devAuthStub: deps.devAuthStub ?? false,
      nodeEnv: deps.nodeEnv ?? 'development',
    }),
  );
  app.use(
    '/api/v1',
    createResponderRouter({
      responderRepo: deps.responderRepo ?? {
        listOfferedForOrg: async () => [],
        getCaseForOrg: async () => null,
        respondToOffer: async () => null,
        updateProgress: async () => null,
      },
      auditLog: deps.auditLog ?? (async () => {}),
      devAuthStub: deps.devAuthStub ?? false,
      nodeEnv: deps.nodeEnv ?? 'development',
    }),
  );
  app.use('/api/v1/reports/:id/images', imagesLimiter);
  app.use(
    '/api/v1',
    createImagesRouter({
      imageRepo: defaultImageRepo,
      storage: deps.imageStorage ?? new LocalDiskImageStorage(),
      processImage: deps.processImage,
      onImagesUploaded: deps.onImagesUploaded,
    }),
  );
  app.use('/api/v1/reports', reportsLimiter);
  app.use('/api/v1', createReportsRouter(deps.insertReport, deps.onReportCreated));

  // Fallback 404 handler for unknown routes
  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found' });
  });

  // Safe error handler (e.g., malformed JSON syntax errors) without leaking stack traces.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    void _next;
    if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
      res.status(400).json({ error: 'Invalid JSON payload' });
      return;
    }
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
