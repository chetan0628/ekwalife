import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { parseConfig } from '../src/config';

const CASE_ID = '11111111-1111-4111-8111-111111111111';
const ORG_ID = '22222222-2222-4222-8222-222222222222';

describe('Auth skeleton, RBAC, org scoping, and audit logs', () => {
  it('refuses to start if DEV_AUTH_STUB=true when NODE_ENV=production', () => {
    expect(() =>
      parseConfig({
        NODE_ENV: 'production',
        API_PORT: '4000',
        CORS_ORIGIN: 'https://ekwalife.example.org',
        DATABASE_URL: 'postgresql://user:pass@127.0.0.1:5432/ekwalife',
        DEV_AUTH_STUB: 'true',
      }),
    ).toThrowError(/DEV_AUTH_STUB/);
  });

  it('denies responder endpoints by default when devAuthStub is false', async () => {
    const app = createApp({
      checkDb: async () => true,
      insertReport: async () => ({ id: CASE_ID, status: 'submitted' }),
      devAuthStub: false,
      nodeEnv: 'development',
    });

    const res = await request(app)
      .get('/api/v1/responder/cases/offered')
      .set('x-dev-actor-id', 'user-1')
      .set('x-dev-role', 'vet_hospital')
      .set('x-dev-org-id', ORG_ID);

    expect(res.status).toBe(401);
  });

  it('enforces role checks (403 for volunteer) and organization scope (403 when org missing)', async () => {
    const app = createApp({
      checkDb: async () => true,
      insertReport: async () => ({ id: CASE_ID, status: 'submitted' }),
      devAuthStub: true,
      nodeEnv: 'test',
    });

    const wrongRole = await request(app)
      .get('/api/v1/responder/cases/offered')
      .set('x-dev-actor-id', 'user-1')
      .set('x-dev-role', 'volunteer')
      .set('x-dev-org-id', ORG_ID);
    expect(wrongRole.status).toBe(403);

    const missingOrg = await request(app)
      .get('/api/v1/responder/cases/offered')
      .set('x-dev-actor-id', 'user-1')
      .set('x-dev-role', 'vet_hospital');
    expect(missingOrg.status).toBe(403);
  });

  it('writes an audit log without personal content on offer accept', async () => {
    const auditLog = vi.fn().mockResolvedValue(undefined);
    const respondToOffer = vi.fn().mockResolvedValue({
      case_id: CASE_ID,
      case_status: 'assigned',
      offer_state: 'accepted',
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
        respondToOffer,
        updateProgress: async () => null,
      },
    });

    const res = await request(app)
      .post(`/api/v1/responder/cases/${CASE_ID}/accept`)
      .set('x-dev-actor-id', 'vet-user-1')
      .set('x-dev-role', 'vet_hospital')
      .set('x-dev-org-id', ORG_ID);

    expect(res.status).toBe(200);
    expect(respondToOffer).toHaveBeenCalledWith({
      caseId: CASE_ID,
      organizationId: ORG_ID,
      action: 'accept',
    });
    expect(auditLog).toHaveBeenCalledWith({
      actorId: 'vet-user-1',
      actorRole: 'vet_hospital',
      organizationId: ORG_ID,
      action: 'case_offer_accept',
      targetType: 'rescue_case',
      targetId: CASE_ID,
    });
  });
});
