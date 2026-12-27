import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

const noopInsertReport = async () => ({ id: '00000000-0000-0000-0000-000000000000', status: 'submitted' });

describe('GET /api/v1/health', () => {
  it('returns 200 OK with database up when DB responds', async () => {
    const app = createApp({
      checkDb: async () => true,
      insertReport: noopInsertReport,
    });

    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(response.body.database).toBe('up');
    expect(response.body.service).toBe('ekwalife-api');
    expect(typeof response.body.timestamp).toBe('string');
  });

  it('returns 503 Service Unavailable with database down when DB fails', async () => {
    const app = createApp({
      checkDb: async () => false,
      insertReport: noopInsertReport,
    });

    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(503);
    expect(response.body.status).toBe('degraded');
    expect(response.body.database).toBe('down');
    expect(response.body.service).toBe('ekwalife-api');
    expect(typeof response.body.timestamp).toBe('string');
  });

  it('never leaks error messages, connection strings, or stack traces when checkDb throws', async () => {
    const leakedSecret = 'postgresql://ekwalife_dev:secret_pw@127.0.0.1:5432/ekwalife';
    const app = createApp({
      checkDb: async () => {
        throw new Error(`Connection failed for ${leakedSecret}`);
      },
      insertReport: noopInsertReport,
    });

    const response = await request(app).get('/api/v1/health');
    const rawBody = JSON.stringify(response.body);

    expect(response.status).toBe(503);
    expect(response.body.status).toBe('degraded');
    expect(response.body.database).toBe('down');
    expect(rawBody).not.toContain(leakedSecret);
    expect(rawBody).not.toContain('Connection failed');
    expect(rawBody).not.toContain('stack');
    expect(response.body).not.toHaveProperty('error');
  });

  it('returns 404 JSON for unknown routes', async () => {
    const app = createApp({
      checkDb: async () => true,
      insertReport: noopInsertReport,
    });

    const response = await request(app).get('/api/v1/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Not found' });
  });
});
