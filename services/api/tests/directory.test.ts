import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import type { Pool } from 'pg';
import { createApp } from '../src/app';
import { createNearbyDirectoryFinder } from '../src/repositories/directory';
import { EMPTY_DIRECTORY_MESSAGE } from '../src/routes/directory';

function makeDirectoryApp(findNearby = vi.fn().mockResolvedValue([])) {
  return {
    app: createApp({
      checkDb: async () => true,
      insertReport: async () => ({ id: '00000000-0000-0000-0000-000000000000', status: 'submitted' }),
      findNearbyOrganizations: findNearby,
    }),
    findNearby,
  };
}

describe('GET /api/v1/directory/nearby', () => {
  it('passes category filter and returns matching nearby organizations', async () => {
    const mockOrg = {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'DEMO Care Clinic',
      type: 'vet_hospital',
      distance_km: 3.45,
      serves_categories: ['dog_cat'],
      public_phone: '0000000000',
      is_demo: true,
    };
    const { app, findNearby } = makeDirectoryApp(vi.fn().mockResolvedValue([mockOrg]));

    const res = await request(app)
      .get('/api/v1/directory/nearby')
      .query({ latitude: '12.9716', longitude: '77.5946', category: 'dog_cat' });

    expect(res.status).toBe(200);
    expect(res.body.results).toEqual([mockOrg]);
    expect(res.body.message).toBeNull();
    expect(findNearby).toHaveBeenCalledWith(
      expect.objectContaining({
        latitude: 12.9716,
        longitude: 77.5946,
        category: 'dog_cat',
        radius_km: 25,
        limit: 10,
      }),
    );
  });

  it('enforces verified-only, wildlife routing, and hides demo rows in production in SQL', async () => {
    const queryMock = vi.fn().mockResolvedValue({ rows: [] });
    const fakePool = { query: queryMock } as unknown as Pool;

    const finderProd = createNearbyDirectoryFinder(fakePool, { includeDemo: false });
    await finderProd({
      latitude: 12.9716,
      longitude: 77.5946,
      category: 'wildlife',
      radius_km: 25,
      limit: 10,
    });

    const [sql, params] = queryMock.mock.calls[0];
    expect(sql).toContain("verification_status = 'verified'");
    expect(sql).toContain("type IN ('wildlife_authority', 'ngo')");
    expect(params[0]).toBe(77.5946); // longitude first
    expect(params[1]).toBe(12.9716); // latitude second
    expect(params[2]).toBe(false); // includeDemo = false in production
    expect(params[4]).toBe('wildlife');
  });

  it('returns 400 on invalid query parameters', async () => {
    const { app } = makeDirectoryApp();

    const badCoords = await request(app)
      .get('/api/v1/directory/nearby')
      .query({ latitude: '999', longitude: '77.5' });
    expect(badCoords.status).toBe(400);

    const badRadius = await request(app)
      .get('/api/v1/directory/nearby')
      .query({ latitude: '12.9', longitude: '77.5', radius_km: '500' });
    expect(badRadius.status).toBe(400);
  });

  it('returns honest empty message when no verified responders are nearby', async () => {
    const { app } = makeDirectoryApp(vi.fn().mockResolvedValue([]));

    const res = await request(app)
      .get('/api/v1/directory/nearby')
      .query({ latitude: '12.9716', longitude: '77.5946' });

    expect(res.status).toBe(200);
    expect(res.body.results).toEqual([]);
    expect(res.body.message).toBe(EMPTY_DIRECTORY_MESSAGE);
  });

  it('returns 503 without stack traces when database query fails', async () => {
    const failingFinder = vi.fn().mockRejectedValue(new Error('SQL syntax error at SELECT *'));
    const { app } = makeDirectoryApp(failingFinder);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await request(app)
      .get('/api/v1/directory/nearby')
      .query({ latitude: '12.9716', longitude: '77.5946' });

    expect(res.status).toBe(503);
    expect(JSON.stringify(res.body)).not.toContain('SQL syntax error');
    expect(JSON.stringify(res.body)).not.toContain('stack');
    errorSpy.mockRestore();
  });
});
