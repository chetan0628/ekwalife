import { createApp } from './app';
import { loadConfig } from './config';
import { checkDatabaseHealth, createDbPool } from './db';
import { ConsoleNotificationAdapter } from './notifications/notifier';
import { createAdminOrganizationRepository } from './repositories/admin';
import { createAuditLogWriter } from './repositories/audit';
import { createNearbyDirectoryFinder } from './repositories/directory';
import { createImageRepository } from './repositories/images';
import { createReportInserter } from './repositories/reports';
import { createTrackingLookup } from './repositories/tracking';
import { createResponderCaseRepository } from './routes/responder';
import {
  createPgDispatchStore,
  DispatchService,
  startDispatchScheduler,
} from './services/dispatch';
import {
  requestAdvisoryAnalysis,
  saveAdvisoryClassification,
} from './services/aiAdvisory';
import { LocalDiskImageStorage } from './storage/imageStorage';

const config = loadConfig();
const pool = createDbPool(config.DATABASE_URL);
const dispatchService = new DispatchService(
  createPgDispatchStore(pool, { includeDemo: config.NODE_ENV !== 'production' }),
  new ConsoleNotificationAdapter(),
);
const stopScheduler = startDispatchScheduler(dispatchService);

const app = createApp({
  checkDb: () => checkDatabaseHealth(pool),
  insertReport: createReportInserter(pool),
  onReportCreated: (report) => dispatchService.dispatchInitialOffers(report),
  findNearbyOrganizations: createNearbyDirectoryFinder(pool, {
    includeDemo: config.NODE_ENV !== 'production',
  }),
  lookupTracking: createTrackingLookup(pool),
  responderRepo: createResponderCaseRepository(pool),
  adminOrgRepo: createAdminOrganizationRepository(pool),
  auditLog: createAuditLogWriter(pool),
  devAuthStub: config.DEV_AUTH_STUB,
  nodeEnv: config.NODE_ENV,
  imageRepo: createImageRepository(pool),
  imageStorage: new LocalDiskImageStorage(),
  onImagesUploaded: config.AI_SERVICE_URL
    ? async ({ reportId, images }) => {
        for (const img of images) {
          const analysis = await requestAdvisoryAnalysis(
            config.AI_SERVICE_URL!,
            img.buffer,
            img.mimeType,
          );
          if (analysis) {
            await saveAdvisoryClassification(pool, {
              reportId,
              imageId: img.id || null,
              analysis,
            });
          }
        }
      }
    : undefined,
  corsOrigin: config.CORS_ORIGIN,
  trustProxy: false,
});

const server = app.listen(config.API_PORT, () => {
  // Never log secrets or personal data on startup.
  console.log(`Ekwalife API (${config.NODE_ENV}) listening on http://localhost:${config.API_PORT}`);
});

let isShuttingDown = false;

function shutdown(signal: string): void {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  console.log(`[server] Received ${signal}, shutting down gracefully...`);

  // Safety timeout in case keep-alive sockets refuse to close.
  const forceExitTimer = setTimeout(() => {
    console.error('[server] Graceful shutdown timed out, forcing exit.');
    process.exit(1);
  }, 10_000);
  forceExitTimer.unref();

  server.close(async () => {
    try {
      stopScheduler();
      await pool.end();
      clearTimeout(forceExitTimer);
      process.exit(0);
    } catch {
      clearTimeout(forceExitTimer);
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
