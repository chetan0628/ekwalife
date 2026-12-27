import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';

const validPayload = {
  category: 'dog_cat',
  description: 'Injured dog near metro station',
  latitude: 12.9716,
  longitude: 77.5946,
};

function makeHardenedApp(overrides?: {
  corsOrigin?: string;
  apiMax?: number;
  reportsMax?: number;
}) {
  return createApp({
    checkDb: async () => true,
    insertReport: vi.fn().mockResolvedValue({
      id: '33333333-3333-4333-8333-333333333333',
      status: 'submitted',
    }),
    corsOrigin: overrides?.corsOrigin ?? 'http://localhost:5173',
    rateLimits: {
      apiMax: overrides?.apiMax ?? 300,
      reportsMax: overrides?.reportsMax ?? 20,
    },
  });
}

describe('Security hardening (helmet, CORS, rate limiting)', () => {
  it('sets helmet security headers on responses', async () => {
    const app = makeHardenedApp();

    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('allows configured CORS_ORIGIN and blocks unknown origins', async () => {
    const app = makeHardenedApp({ corsOrigin: 'http://localhost:5173' });

    const allowed = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:5173');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');

    const blocked = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://evil.example.com');
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('enforces per-IP rate limit on POST /api/v1/reports and returns safe 429 JSON', async () => {
    const app = makeHardenedApp({ reportsMax: 2, apiMax: 100 });

    const first = await request(app).post('/api/v1/reports').send(validPayload);
    const second = await request(app).post('/api/v1/reports').send(validPayload);
    const third = await request(app).post('/api/v1/reports').send(validPayload);

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(third.status).toBe(429);
    expect(third.body.error).toContain('Too many requests');
    expect(third.body.error).toContain('veterinary hospital or animal helpline');
    expect(JSON.stringify(third.body)).not.toContain('stack');
  });

  it('enforces whole-API rate limit while excluding /api/v1/health', async () => {
    const app = makeHardenedApp({ apiMax: 2, reportsMax: 10 });

    await request(app).get('/api/v1/unknown-1');
    await request(app).get('/api/v1/unknown-2');
    const limited = await request(app).get('/api/v1/unknown-3');
    expect(limited.status).toBe(429);

    const health = await request(app).get('/api/v1/health');
    expect(health.status).toBe(200);
  });

  it('keeps 404 and malformed JSON 400 error responses clean', async () => {
    const app = makeHardenedApp();

    const notFound = await request(app).get('/api/v1/missing');
    expect(notFound.status).toBe(404);
    expect(notFound.body).toEqual({ error: 'Not found' });

    const badJson = await request(app)
      .post('/api/v1/reports')
      .set('Content-Type', 'application/json')
      .send('{"category": ');
    expect(badJson.status).toBe(400);
    expect(badJson.body).toEqual({ error: 'Invalid JSON payload' });
  });
});
