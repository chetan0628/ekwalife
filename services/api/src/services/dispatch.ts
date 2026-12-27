import { Pool } from 'pg';
import { NotificationAdapter } from '../notifications/notifier';
import { AnimalCategory } from '../schemas/report';
import { ReportStatus } from './caseLifecycle';

export interface DispatchCandidate {
  id: string;
  distance_km: number;
  service_radius_km: number;
}

export interface DispatchCaseRecord {
  id: string;
  report_id: string;
  category: AnimalCategory;
  latitude: number;
  longitude: number;
  status: ReportStatus;
  dispatch_round: number;
  needs_human_review: boolean;
}

export interface DispatchStore {
  ensureCaseForReport(reportId: string): Promise<DispatchCaseRecord>;
  findEligibleCandidates(input: {
    category: AnimalCategory;
    latitude: number;
    longitude: number;
    excludeOrgIds: string[];
    limit: number;
  }): Promise<DispatchCandidate[]>;
  listPreviouslyOfferedOrgIds(caseId: string): Promise<string[]>;
  createOffers(input: {
    caseId: string;
    organizationIds: string[];
    expiresAt: Date;
    nextRound: number;
  }): Promise<void>;
  flagNeedsHumanReview(input: { caseId: string; reason: string }): Promise<void>;
  expireOverdueOffers(now: Date): Promise<number>;
  listCasesNeedingEscalation(): Promise<DispatchCaseRecord[]>;
}

export interface DispatchConfig {
  offerTtlMs?: number;
  maxRounds?: number;
  batchSize?: number;
  now?: () => Date;
}

const DEFAULT_OFFER_TTL_MS = 10 * 60 * 1000; // 10 minutes
const DEFAULT_MAX_ROUNDS = 3;
const DEFAULT_BATCH_SIZE = 3;

/**
 * Coordinates initial dispatch offers and DB-backed escalation rounds.
 * Idempotent across restarts; never discards an emergency.
 */
export class DispatchService {
  private readonly offerTtlMs: number;
  private readonly maxRounds: number;
  private readonly batchSize: number;
  private readonly now: () => Date;

  constructor(
    private readonly store: DispatchStore,
    private readonly notifier: NotificationAdapter,
    config: DispatchConfig = {},
  ) {
    this.offerTtlMs = config.offerTtlMs ?? DEFAULT_OFFER_TTL_MS;
    this.maxRounds = config.maxRounds ?? DEFAULT_MAX_ROUNDS;
    this.batchSize = config.batchSize ?? DEFAULT_BATCH_SIZE;
    this.now = config.now ?? (() => new Date());
  }

  async dispatchInitialOffers(report: {
    reportId: string;
    category: AnimalCategory;
    latitude: number;
    longitude: number;
  }): Promise<void> {
    const rescueCase = await this.store.ensureCaseForReport(report.reportId);

    // Idempotency guard: if already dispatched or closed/assigned, do not re-offer round 1.
    if (
      rescueCase.dispatch_round > 0 ||
      rescueCase.needs_human_review ||
      rescueCase.status === 'assigned' ||
      rescueCase.status === 'resolved' ||
      rescueCase.status === 'closed'
    ) {
      return;
    }

    await this.offerNextRound(rescueCase);
  }

  async processEscalations(): Promise<void> {
    await this.store.expireOverdueOffers(this.now());
    const cases = await this.store.listCasesNeedingEscalation();

    for (const rescueCase of cases) {
      if (rescueCase.dispatch_round >= this.maxRounds) {
        const reason = `All ${this.maxRounds} dispatch rounds exhausted without acceptance.`;
        await this.store.flagNeedsHumanReview({ caseId: rescueCase.id, reason });
        await this.notifier.notifyNeedsHumanReview({ caseId: rescueCase.id, reason });
        continue;
      }

      await this.offerNextRound(rescueCase);
    }
  }

  private async offerNextRound(rescueCase: DispatchCaseRecord): Promise<void> {
    const excludeOrgIds = await this.store.listPreviouslyOfferedOrgIds(rescueCase.id);
    const candidates = await this.store.findEligibleCandidates({
      category: rescueCase.category,
      latitude: rescueCase.latitude,
      longitude: rescueCase.longitude,
      excludeOrgIds,
      limit: this.batchSize,
    });

    if (candidates.length === 0) {
      const reason =
        rescueCase.dispatch_round === 0
          ? 'No verified eligible organizations found within service radius.'
          : 'No remaining verified eligible organizations to escalate to.';
      await this.store.flagNeedsHumanReview({ caseId: rescueCase.id, reason });
      await this.notifier.notifyNeedsHumanReview({ caseId: rescueCase.id, reason });
      return;
    }

    const nextRound = rescueCase.dispatch_round + 1;
    const expiresAt = new Date(this.now().getTime() + this.offerTtlMs);
    const orgIds = candidates.map((c) => c.id);

    await this.store.createOffers({
      caseId: rescueCase.id,
      organizationIds: orgIds,
      expiresAt,
      nextRound,
    });

    for (const orgId of orgIds) {
      await this.notifier.notifyOffer({
        caseId: rescueCase.id,
        organizationId: orgId,
        round: nextRound,
      });
    }
  }
}

/**
 * PostgreSQL implementation of DispatchStore using parameterized queries.
 */
export function createPgDispatchStore(pool: Pool, options: { includeDemo: boolean }): DispatchStore {
  return {
    async ensureCaseForReport(reportId: string): Promise<DispatchCaseRecord> {
      await pool.query(
        `INSERT INTO rescue_cases (report_id, status)
         VALUES ($1, 'submitted')
         ON CONFLICT (report_id) DO NOTHING`,
        [reportId],
      );

      const res = await pool.query<DispatchCaseRecord>(
        `SELECT
           rc.id,
           rc.report_id,
           ar.category,
           ST_Y(ar.location::geometry)::float8 AS latitude,
           ST_X(ar.location::geometry)::float8 AS longitude,
           rc.status,
           rc.dispatch_round,
           rc.needs_human_review
         FROM rescue_cases rc
         JOIN animal_reports ar ON ar.id = rc.report_id
         WHERE rc.report_id = $1`,
        [reportId],
      );
      return res.rows[0];
    },

    async findEligibleCandidates(input) {
      const res = await pool.query<DispatchCandidate>(
        `SELECT
           id,
           (ST_Distance(location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography) / 1000.0)::float8 AS distance_km,
           service_radius_km
         FROM organizations
         WHERE verification_status = 'verified'
           AND ($3::boolean = true OR is_demo = false)
           AND $4::animal_category = ANY(serves_categories)
           AND ($4::animal_category IS DISTINCT FROM 'wildlife'::animal_category OR type IN ('wildlife_authority', 'ngo'))
           AND ST_DWithin(
             location,
             ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
             service_radius_km * 1000.0
           )
           AND NOT (id = ANY($5::uuid[]))
         ORDER BY ST_Distance(location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography) ASC
         LIMIT $6`,
        [
          input.longitude,
          input.latitude,
          options.includeDemo,
          input.category,
          input.excludeOrgIds,
          input.limit,
        ],
      );
      return res.rows;
    },

    async listPreviouslyOfferedOrgIds(caseId: string): Promise<string[]> {
      const res = await pool.query<{ organization_id: string }>(
        'SELECT organization_id FROM case_assignments WHERE case_id = $1',
        [caseId],
      );
      return res.rows.map((r) => r.organization_id);
    },

    async createOffers(input) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        for (const orgId of input.organizationIds) {
          await client.query(
            `INSERT INTO case_assignments (case_id, organization_id, state, expires_at)
             VALUES ($1, $2, 'offered', $3)
             ON CONFLICT (case_id, organization_id) DO NOTHING`,
            [input.caseId, orgId, input.expiresAt.toISOString()],
          );
        }
        await client.query(
          `UPDATE rescue_cases
           SET dispatch_round = $1, updated_at = now()
           WHERE id = $2`,
          [input.nextRound, input.caseId],
        );
        await client.query(
          `INSERT INTO case_events (case_id, event_type, actor_type, note)
           VALUES ($1, 'offers_sent', 'system', $2)`,
          [input.caseId, `Round ${input.nextRound}: offered to ${input.organizationIds.length} org(s)`],
        );
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },

    async flagNeedsHumanReview(input) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(
          `UPDATE rescue_cases
           SET needs_human_review = true, updated_at = now()
           WHERE id = $1`,
          [input.caseId],
        );
        await client.query(
          `INSERT INTO case_events (case_id, event_type, actor_type, note)
           VALUES ($1, 'needs_human_review', 'system', $2)`,
          [input.caseId, input.reason],
        );
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },

    async expireOverdueOffers(now: Date): Promise<number> {
      const res = await pool.query<{ case_id: string }>(
        `UPDATE case_assignments
         SET state = 'expired', responded_at = $1
         WHERE state = 'offered' AND expires_at <= $1
         RETURNING case_id`,
        [now.toISOString()],
      );

      for (const row of res.rows) {
        await pool.query(
          `INSERT INTO case_events (case_id, event_type, actor_type, note)
           VALUES ($1, 'offer_expired', 'system', 'Offer expired after timeout')`,
          [row.case_id],
        );
      }

      return res.rowCount ?? 0;
    },

    async listCasesNeedingEscalation(): Promise<DispatchCaseRecord[]> {
      const res = await pool.query<DispatchCaseRecord>(
        `SELECT
           rc.id,
           rc.report_id,
           ar.category,
           ST_Y(ar.location::geometry)::float8 AS latitude,
           ST_X(ar.location::geometry)::float8 AS longitude,
           rc.status,
           rc.dispatch_round,
           rc.needs_human_review
         FROM rescue_cases rc
         JOIN animal_reports ar ON ar.id = rc.report_id
         WHERE rc.status IN ('submitted', 'under_review')
           AND rc.needs_human_review = false
           AND NOT EXISTS (
             SELECT 1 FROM case_assignments ca
             WHERE ca.case_id = rc.id AND ca.state = 'offered'
           )`,
      );
      return res.rows;
    },
  };
}

/**
 * In-process escalation scheduler (trade-off vs Redis/BullMQ queue: zero extra infra for single-instance
 * deployment, and all state persists in PostgreSQL so restarts are safe).
 */
export function startDispatchScheduler(
  dispatchService: DispatchService,
  intervalMs = 60_000,
): () => void {
  let running = false;

  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await dispatchService.processEscalations();
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : 'UNKNOWN';
      console.error('[dispatch] Escalation tick failed', { code });
    } finally {
      running = false;
    }
  }, intervalMs);

  timer.unref();

  return () => {
    clearInterval(timer);
  };
}
