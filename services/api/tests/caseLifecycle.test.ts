import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { hashToken } from '../src/lib/tokens';
import {
  CaseTransitionError,
  filterEligibleOrganizations,
  transitionCaseOnOfferResponse,
  transitionCaseStatus,
} from '../src/services/caseLifecycle';

describe('Case lifecycle state machine', () => {
  it('assigns a case ONLY when a verified organization explicitly accepts', () => {
    const res = transitionCaseOnOfferResponse({
      caseStatus: 'submitted',
      offerState: 'offered',
      organizationVerificationStatus: 'verified',
      action: 'accept',
    });

    expect(res).toEqual({
      nextCaseStatus: 'assigned',
      nextOfferState: 'accepted',
      responderAccepted: true,
      eventType: 'offer_accepted',
    });
  });

  it('rejects acceptance by pending or suspended organizations', () => {
    expect(() =>
      transitionCaseOnOfferResponse({
        caseStatus: 'submitted',
        offerState: 'offered',
        organizationVerificationStatus: 'pending',
        action: 'accept',
      }),
    ).toThrow(CaseTransitionError);

    expect(() =>
      transitionCaseOnOfferResponse({
        caseStatus: 'submitted',
        offerState: 'offered',
        organizationVerificationStatus: 'suspended',
        action: 'accept',
      }),
    ).toThrow(CaseTransitionError);
  });

  it('never marks a case assigned when an offer is declined or expired', () => {
    const declined = transitionCaseOnOfferResponse({
      caseStatus: 'submitted',
      offerState: 'offered',
      organizationVerificationStatus: 'verified',
      action: 'decline',
    });
    expect(declined.nextCaseStatus).toBe('submitted');
    expect(declined.responderAccepted).toBe(false);

    const expired = transitionCaseOnOfferResponse({
      caseStatus: 'under_review',
      offerState: 'offered',
      organizationVerificationStatus: 'verified',
      action: 'expire',
    });
    expect(expired.nextCaseStatus).toBe('under_review');
    expect(expired.responderAccepted).toBe(false);
  });

  it('rejects illegal status transitions and double-responses to offers', () => {
    expect(() => transitionCaseStatus('submitted', 'resolved')).toThrow(CaseTransitionError);
    expect(() => transitionCaseStatus('closed', 'assigned')).toThrow(CaseTransitionError);
    expect(() =>
      transitionCaseOnOfferResponse({
        caseStatus: 'assigned',
        offerState: 'accepted',
        organizationVerificationStatus: 'verified',
        action: 'decline',
      }),
    ).toThrow(CaseTransitionError);
  });

  it('filters eligible organizations by verification, category, wildlife rule, and radius', () => {
    const eligible = filterEligibleOrganizations('wildlife', [
      {
        id: '1',
        name: 'DEMO Wildlife Authority',
        type: 'wildlife_authority',
        verification_status: 'verified',
        serves_categories: ['wildlife'],
        distance_km: 12,
        service_radius_km: 50,
        public_phone: '0000000000',
        is_demo: true,
      },
      {
        id: '2',
        name: 'DEMO Unverified NGO',
        type: 'ngo',
        verification_status: 'pending',
        serves_categories: ['wildlife'],
        distance_km: 5,
        service_radius_km: 50,
        public_phone: '0000000000',
        is_demo: true,
      },
      {
        id: '3',
        name: 'DEMO Out of Range NGO',
        type: 'ngo',
        verification_status: 'verified',
        serves_categories: ['wildlife'],
        distance_km: 60,
        service_radius_km: 25,
        public_phone: '0000000000',
        is_demo: true,
      },
    ]);

    expect(eligible.map((o) => o.id)).toEqual(['1']);
  });
});

describe('POST /api/v1/track', () => {
  const reportId = '11111111-1111-4111-8111-111111111111';
  const trackingCode = 'ABC12345';

  it('returns safe honest summary without responder PII or locations', async () => {
    const app = createApp({
      checkDb: async () => true,
      insertReport: async () => ({ id: reportId, status: 'submitted' }),
      lookupTracking: vi.fn().mockResolvedValue({
        id: reportId,
        status: 'submitted',
        tracking_code_hash: hashToken(trackingCode),
        last_updated_at: '2026-12-27T12:00:00.000Z',
        responder_accepted: false,
      }),
    });

    const res = await request(app)
      .post('/api/v1/track')
      .send({ report_id: reportId, tracking_code: trackingCode });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'submitted',
      summary: 'Report received. No responder has accepted this case yet.',
      last_updated_at: '2026-12-27T12:00:00.000Z',
      responder_accepted: false,
    });
  });

  it('returns uniform 404 for wrong tracking code', async () => {
    const app = createApp({
      checkDb: async () => true,
      insertReport: async () => ({ id: reportId, status: 'submitted' }),
      lookupTracking: vi.fn().mockResolvedValue({
        id: reportId,
        status: 'submitted',
        tracking_code_hash: hashToken(trackingCode),
        last_updated_at: '2026-12-27T12:00:00.000Z',
        responder_accepted: false,
      }),
    });

    const res = await request(app)
      .post('/api/v1/track')
      .send({ report_id: reportId, tracking_code: 'WRONGCODE' });

    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Report not found or invalid tracking code.');
  });
});
