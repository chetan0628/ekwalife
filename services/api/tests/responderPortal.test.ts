import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';

const CASE_ID = '11111111-1111-4111-8111-111111111111';
const ORG_A = '22222222-2222-4222-8222-222222222222';
const ORG_B = '33333333-3333-4333-8333-333333333333';

describe('Responder portal scoping, redaction, and progress updates', () => {
  it('hides exact coordinates and phone before acceptance, and reveals them only to the accepting org', async () => {
    const getCaseForOrg = vi.fn().mockImplementation(async (caseId: string, orgId: string) => {
      if (orgId === ORG_B) return null; // Org B cannot see Org A's case
      return {
        case_id: caseId,
        category: 'dog_cat',
        short_description: 'Injured stray dog',
        approximate_distance_km: 3,
        approximate_area: 'Indiranagar',
        case_status: 'assigned',
        offer_state: 'accepted',
        offered_at: '2026-12-27T10:00:00.000Z',
        description: 'Injured stray dog near metro pillar 42',
        latitude: 12.9716,
        longitude: 77.5946,
        contact_phone: '+919876543210',
      };
    });

    const app = createApp({
      checkDb: async () => true,
      insertReport: async () => ({ id: CASE_ID, status: 'submitted' }),
      devAuthStub: true,
      nodeEnv: 'test',
      responderRepo: {
        listOfferedForOrg: async () => [
          {
            case_id: CASE_ID,
            category: 'dog_cat',
            short_description: 'Injured stray dog',
            approximate_distance_km: 3,
            approximate_area: 'Indiranagar',
            case_status: 'submitted',
            offer_state: 'offered',
            offered_at: '2026-12-27T10:00:00.000Z',
          },
        ],
        getCaseForOrg,
        respondToOffer: async () => null,
        updateProgress: async () => null,
      },
    });

    // List offered cases: no exact lat/lng or phone
    const listRes = await request(app)
      .get('/api/v1/responder/cases/offered')
      .set('x-dev-actor-id', 'u1')
      .set('x-dev-role', 'vet_hospital')
      .set('x-dev-org-id', ORG_A);

    expect(listRes.status).toBe(200);
    expect(listRes.body.cases[0]).not.toHaveProperty('latitude');
    expect(listRes.body.cases[0]).not.toHaveProperty('contact_phone');

    // Org B cannot view Org A's case
    const orgBRes = await request(app)
      .get(`/api/v1/responder/cases/${CASE_ID}`)
      .set('x-dev-actor-id', 'u2')
      .set('x-dev-role', 'vet_hospital')
      .set('x-dev-org-id', ORG_B);
    expect(orgBRes.status).toBe(404);

    // Org A (accepted) sees exact location and phone
    const orgARes = await request(app)
      .get(`/api/v1/responder/cases/${CASE_ID}`)
      .set('x-dev-actor-id', 'u1')
      .set('x-dev-role', 'vet_hospital')
      .set('x-dev-org-id', ORG_A);
    expect(orgARes.status).toBe(200);
    expect(orgARes.body.case.latitude).toBe(12.9716);
    expect(orgARes.body.case.contact_phone).toBe('+919876543210');
  });

  it('updates progress stage and writes an audit log', async () => {
    const auditLog = vi.fn().mockResolvedValue(undefined);
    const updateProgress = vi.fn().mockResolvedValue({
      case_id: CASE_ID,
      case_status: 'assigned',
      stage: 'en_route',
    });

    const app = createApp({
      checkDb: async () => true,
      insertReport: async () => ({ id: CASE_ID, status: 'submitted' }),
      devAuthStub: true,
      nodeEnv: 'test',
      auditLog,
      responderRepo: {
        listOfferedForOrg: async () => [],
        getCaseForOrg: async () => null,
        respondToOffer: async () => null,
        updateProgress,
      },
    });

    const res = await request(app)
      .post(`/api/v1/responder/cases/${CASE_ID}/progress`)
      .set('x-dev-actor-id', 'u1')
      .set('x-dev-role', 'vet_hospital')
      .set('x-dev-org-id', ORG_A)
      .send({ stage: 'en_route' });

    expect(res.status).toBe(200);
    expect(res.body.stage).toBe('en_route');
    expect(auditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'case_progress_en_route',
        targetId: CASE_ID,
      }),
    );
  });
});
