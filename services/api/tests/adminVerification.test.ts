import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { filterEligibleOrganizations } from '../src/services/caseLifecycle';

const ORG_ID = '11111111-1111-4111-8111-111111111111';

describe('Admin organization verification workflow', () => {
  it('denies by default and blocks non-admin roles', async () => {
    const appNoStub = createApp({
      checkDb: async () => true,
      insertReport: async () => ({ id: ORG_ID, status: 'submitted' }),
      devAuthStub: false,
    });

    const unauth = await request(appNoStub)
      .get('/api/v1/admin/organizations/pending')
      .set('x-dev-actor-id', 'admin-1')
      .set('x-dev-role', 'super_admin');
    expect(unauth.status).toBe(401);

    const appStub = createApp({
      checkDb: async () => true,
      insertReport: async () => ({ id: ORG_ID, status: 'submitted' }),
      devAuthStub: true,
      nodeEnv: 'test',
    });

    const forbidden = await request(appStub)
      .get('/api/v1/admin/organizations/pending')
      .set('x-dev-actor-id', 'vet-1')
      .set('x-dev-role', 'vet_hospital');
    expect(forbidden.status).toBe(403);
  });

  it('rejects verification when checklist fields are incomplete (contact_verified/site_verified false)', async () => {
    const recordVerificationDecision = vi.fn();
    const app = createApp({
      checkDb: async () => true,
      insertReport: async () => ({ id: ORG_ID, status: 'submitted' }),
      devAuthStub: true,
      nodeEnv: 'test',
      adminOrgRepo: {
        listPendingOrganizations: async () => [],
        getOrganizationById: async () => null,
        recordVerificationDecision,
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
    });

    const res = await request(app)
      .post(`/api/v1/admin/organizations/${ORG_ID}/verification`)
      .set('x-dev-actor-id', 'coord-1')
      .set('x-dev-role', 'city_coordinator')
      .send({
        document_reference: 'REG-2026-001',
        contact_verified: true,
        site_verified: false,
        decision: 'verified',
      });

    expect(res.status).toBe(400);
    expect(recordVerificationDecision).not.toHaveBeenCalled();
  });

  it('records verified decision with full checklist and writes an audit log', async () => {
    const auditLog = vi.fn().mockResolvedValue(undefined);
    const recordVerificationDecision = vi.fn().mockResolvedValue({
      id: '33333333-3333-4333-8333-333333333333',
      organization_id: ORG_ID,
      decision: 'verified',
      decided_at: '2026-12-27T12:00:00.000Z',
    });

    const app = createApp({
      checkDb: async () => true,
      insertReport: async () => ({ id: ORG_ID, status: 'submitted' }),
      devAuthStub: true,
      nodeEnv: 'test',
      auditLog,
      adminOrgRepo: {
        listPendingOrganizations: async () => [],
        getOrganizationById: async () => null,
        recordVerificationDecision,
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
    });

    const res = await request(app)
      .post(`/api/v1/admin/organizations/${ORG_ID}/verification`)
      .set('x-dev-actor-id', 'coord-1')
      .set('x-dev-role', 'city_coordinator')
      .send({
        document_reference: 'REG-2026-001',
        contact_verified: true,
        site_verified: true,
        notes: 'Checked registration certificate',
        decision: 'verified',
      });

    expect(res.status).toBe(201);
    expect(auditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: 'coord-1',
        actorRole: 'city_coordinator',
        action: 'organization_verification_verified',
        targetType: 'organization',
        targetId: ORG_ID,
      }),
    );
  });

  it('excludes suspended organizations from dispatch offers', () => {
    const eligible = filterEligibleOrganizations('dog_cat', [
      {
        id: ORG_ID,
        name: 'DEMO Suspended Clinic',
        type: 'vet_hospital',
        verification_status: 'suspended',
        serves_categories: ['dog_cat'],
        distance_km: 2,
        service_radius_km: 25,
        public_phone: '0000000000',
        is_demo: true,
      },
    ]);

    expect(eligible).toEqual([]);
  });
});
