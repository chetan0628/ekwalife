import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { NotificationAdapter } from '../src/notifications/notifier';
import {
  DispatchCandidate,
  DispatchCaseRecord,
  DispatchService,
  DispatchStore,
} from '../src/services/dispatch';
import { AssignmentState, transitionCaseOnOfferResponse } from '../src/services/caseLifecycle';

function makeInMemoryDispatchEnv(candidates: DispatchCandidate[]) {
  let currentTime = new Date('2026-12-27T10:00:00.000Z');
  const cases = new Map<string, DispatchCaseRecord>();
  const offers: Array<{
    caseId: string;
    organizationId: string;
    state: AssignmentState;
    expiresAt: Date;
  }> = [];
  const events: Array<{ caseId: string; eventType: string; note: string }> = [];

  const store: DispatchStore = {
    async ensureCaseForReport(reportId) {
      let existing = Array.from(cases.values()).find((c) => c.report_id === reportId);
      if (!existing) {
        existing = {
          id: `case-${reportId}`,
          report_id: reportId,
          category: 'dog_cat',
          latitude: 12.9716,
          longitude: 77.5946,
          status: 'submitted',
          dispatch_round: 0,
          needs_human_review: false,
        };
        cases.set(existing.id, existing);
      }
      return { ...existing };
    },

    async findEligibleCandidates({ excludeOrgIds, limit }) {
      return candidates.filter((c) => !excludeOrgIds.includes(c.id)).slice(0, limit);
    },

    async listPreviouslyOfferedOrgIds(caseId) {
      return offers.filter((o) => o.caseId === caseId).map((o) => o.organizationId);
    },

    async createOffers({ caseId, organizationIds, expiresAt, nextRound }) {
      for (const orgId of organizationIds) {
        if (!offers.some((o) => o.caseId === caseId && o.organizationId === orgId)) {
          offers.push({ caseId, organizationId: orgId, state: 'offered', expiresAt });
        }
      }
      const c = cases.get(caseId)!;
      c.dispatch_round = nextRound;
      events.push({ caseId, eventType: 'offers_sent', note: `Round ${nextRound}` });
    },

    async flagNeedsHumanReview({ caseId, reason }) {
      const c = cases.get(caseId)!;
      c.needs_human_review = true;
      events.push({ caseId, eventType: 'needs_human_review', note: reason });
    },

    async expireOverdueOffers(now) {
      let count = 0;
      for (const o of offers) {
        if (o.state === 'offered' && o.expiresAt <= now) {
          o.state = 'expired';
          count++;
          events.push({ caseId: o.caseId, eventType: 'offer_expired', note: 'Expired' });
        }
      }
      return count;
    },

    async listCasesNeedingEscalation() {
      return Array.from(cases.values())
        .filter(
          (c) =>
            (c.status === 'submitted' || c.status === 'under_review') &&
            !c.needs_human_review &&
            !offers.some((o) => o.caseId === c.id && o.state === 'offered'),
        )
        .map((c) => ({ ...c }));
    },
  };

  const notifier: NotificationAdapter = {
    notifyOffer: vi.fn().mockResolvedValue(undefined),
    notifyNeedsHumanReview: vi.fn().mockResolvedValue(undefined),
  };

  const service = new DispatchService(store, notifier, {
    offerTtlMs: 10 * 60 * 1000,
    maxRounds: 2,
    batchSize: 3,
    now: () => currentTime,
  });

  return {
    service,
    cases,
    offers,
    events,
    notifier,
    advanceMinutes: (mins: number) => {
      currentTime = new Date(currentTime.getTime() + mins * 60 * 1000);
    },
  };
}

describe('Dispatch offers and escalation', () => {
  it('offers up to 3 nearest eligible orgs and is idempotent on restart', async () => {
    const env = makeInMemoryDispatchEnv([
      { id: 'org-1', distance_km: 1, service_radius_km: 25 },
      { id: 'org-2', distance_km: 2, service_radius_km: 25 },
      { id: 'org-3', distance_km: 3, service_radius_km: 25 },
      { id: 'org-4', distance_km: 4, service_radius_km: 25 },
    ]);

    await env.service.dispatchInitialOffers({
      reportId: 'rep-1',
      category: 'dog_cat',
      latitude: 12.97,
      longitude: 77.59,
    });
    // Simulate restart / duplicate call
    await env.service.dispatchInitialOffers({
      reportId: 'rep-1',
      category: 'dog_cat',
      latitude: 12.97,
      longitude: 77.59,
    });

    expect(env.offers.map((o) => o.organizationId)).toEqual(['org-1', 'org-2', 'org-3']);
    expect(env.cases.get('case-rep-1')?.status).toBe('submitted');
  });

  it('expires offers after 10 minutes using fake clock, escalates, and flags needs_human_review when exhausted', async () => {
    const env = makeInMemoryDispatchEnv([
      { id: 'org-1', distance_km: 1, service_radius_km: 25 },
      { id: 'org-2', distance_km: 2, service_radius_km: 25 },
      { id: 'org-3', distance_km: 3, service_radius_km: 25 },
      { id: 'org-4', distance_km: 4, service_radius_km: 25 },
    ]);

    await env.service.dispatchInitialOffers({
      reportId: 'rep-2',
      category: 'dog_cat',
      latitude: 12.97,
      longitude: 77.59,
    });

    // Before 10 minutes: no expiry
    env.advanceMinutes(5);
    await env.service.processEscalations();
    expect(env.offers.every((o) => o.state === 'offered')).toBe(true);

    // Past 10 minutes: round 1 expires, escalates to org-4 (round 2)
    env.advanceMinutes(6);
    await env.service.processEscalations();
    expect(env.offers.filter((o) => o.state === 'expired')).toHaveLength(3);
    expect(env.offers.some((o) => o.organizationId === 'org-4' && o.state === 'offered')).toBe(true);
    expect(env.cases.get('case-rep-2')?.status).toBe('submitted');

    // Past another 10 minutes: round 2 expires, maxRounds=2 reached -> needs_human_review
    env.advanceMinutes(11);
    await env.service.processEscalations();
    expect(env.cases.get('case-rep-2')?.needs_human_review).toBe(true);
    expect(env.cases.get('case-rep-2')?.status).toBe('submitted'); // NEVER assigned!
    expect(env.notifier.notifyNeedsHumanReview).toHaveBeenCalledTimes(1);
  });

  it('flags needs_human_review immediately when no eligible organization exists', async () => {
    const env = makeInMemoryDispatchEnv([]);

    await env.service.dispatchInitialOffers({
      reportId: 'rep-3',
      category: 'wildlife',
      latitude: 12.97,
      longitude: 77.59,
    });

    expect(env.cases.get('case-rep-3')?.needs_human_review).toBe(true);
    expect(env.events.some((e) => e.eventType === 'needs_human_review')).toBe(true);
  });

  it('enforces no-false-promise rule on decline vs accept', () => {
    const declined = transitionCaseOnOfferResponse({
      caseStatus: 'submitted',
      offerState: 'offered',
      organizationVerificationStatus: 'verified',
      action: 'decline',
    });
    expect(declined.nextCaseStatus).toBe('submitted');
    expect(declined.responderAccepted).toBe(false);

    const accepted = transitionCaseOnOfferResponse({
      caseStatus: 'submitted',
      offerState: 'offered',
      organizationVerificationStatus: 'verified',
      action: 'accept',
    });
    expect(accepted.nextCaseStatus).toBe('assigned');
    expect(accepted.responderAccepted).toBe(true);
  });

  it('still returns 201 from POST /api/v1/reports even if post-submit dispatch fails', async () => {
    const app = createApp({
      checkDb: async () => true,
      insertReport: async () => ({ id: '11111111-1111-4111-8111-111111111111', status: 'submitted' }),
      onReportCreated: async () => {
        throw new Error('Dispatch error');
      },
    });
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await request(app).post('/api/v1/reports').send({
      category: 'dog_cat',
      description: 'Injured dog near park',
      latitude: 12.9716,
      longitude: 77.5946,
    });

    expect(res.status).toBe(201);
    expect(res.body.message).toBe('Report received. No responder has been assigned yet.');
    errorSpy.mockRestore();
  });
});
