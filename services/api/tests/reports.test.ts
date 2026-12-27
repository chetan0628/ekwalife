import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import type { Pool } from 'pg';
import { createApp } from '../src/app';
import { createReportInserter } from '../src/repositories/reports';

const validPayload = {
  category: 'dog_cat',
  description: 'Injured stray dog near metro pillar 42, limping on front left leg.',
  latitude: 12.9716,
  longitude: 77.5946,
  location_text: 'Indiranagar 100ft Road',
  contact_phone: '+91 98765-43210',
};

function makeTestApp(
  insertReport = vi.fn().mockResolvedValue({
    id: '11111111-1111-4111-8111-111111111111',
    status: 'submitted',
  }),
) {
  return {
    app: createApp({
      checkDb: async () => true,
      insertReport,
    }),
    insertReport,
  };
}

describe('POST /api/v1/reports', () => {
  it('accepts a valid report, returns 201 with honest status, and never returns contact_phone', async () => {
    const { app, insertReport } = makeTestApp();

    const response = await request(app).post('/api/v1/reports').send(validPayload);

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      id: '11111111-1111-4111-8111-111111111111',
      status: 'submitted',
      message: 'Report received. No responder has been assigned yet.',
      warnings: [],
    });
    expect(JSON.stringify(response.body)).not.toContain('98765');
    expect(response.body).not.toHaveProperty('contact_phone');
    expect(insertReport).toHaveBeenCalledTimes(1);
  });

  it('passes longitude before latitude to PostGIS ST_MakePoint', async () => {
    const queryMock = vi.fn().mockResolvedValue({
      rows: [{ id: '22222222-2222-4222-8222-222222222222', status: 'submitted' }],
    });
    const fakePool = { query: queryMock } as unknown as Pool;
    const inserter = createReportInserter(fakePool);

    await inserter({
      category: 'wildlife',
      description: 'Injured owl near park',
      latitude: 12.9716,
      longitude: 77.5946,
    });

    expect(queryMock).toHaveBeenCalledTimes(1);
    const [sql, params] = queryMock.mock.calls[0];
    expect(sql).toContain('ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography');
    // $3 is longitude (index 2), $4 is latitude (index 3)
    expect(params[2]).toBe(77.5946);
    expect(params[3]).toBe(12.9716);
  });

  it('rejects invalid category with 400 and does not echo submitted value', async () => {
    const { app } = makeTestApp();

    const response = await request(app)
      .post('/api/v1/reports')
      .send({ ...validPayload, category: 'dinosaur_secret_val' });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Validation failed');
    expect(JSON.stringify(response.body)).not.toContain('dinosaur_secret_val');
  });

  it('rejects out-of-range latitude and longitude with 400', async () => {
    const { app } = makeTestApp();

    const badLat = await request(app)
      .post('/api/v1/reports')
      .send({ ...validPayload, latitude: 95 });
    expect(badLat.status).toBe(400);

    const badLng = await request(app)
      .post('/api/v1/reports')
      .send({ ...validPayload, longitude: -181 });
    expect(badLng.status).toBe(400);
  });

  it('accepts swapped-looking coordinates if within valid -90..90 / -180..180 with a non-blocking warning', async () => {
    const { app } = makeTestApp();

    // Swapped India coords (lat 77.59 is outside India's 6..37.5, but valid WGS84 -90..90)
    const response = await request(app)
      .post('/api/v1/reports')
      .send({ ...validPayload, latitude: 77.5946, longitude: 12.9716 });

    expect(response.status).toBe(201);
    expect(response.body.status).toBe('submitted');
    expect(response.body.warnings.length).toBeGreaterThan(0);
  });

  it('rejects empty and whitespace-only descriptions with 400', async () => {
    const { app } = makeTestApp();

    const emptyRes = await request(app)
      .post('/api/v1/reports')
      .send({ ...validPayload, description: '' });
    expect(emptyRes.status).toBe(400);

    const wsRes = await request(app)
      .post('/api/v1/reports')
      .send({ ...validPayload, description: '   \n\t  ' });
    expect(wsRes.status).toBe(400);
  });

  it('rejects oversized description (>1000 chars) with 400', async () => {
    const { app } = makeTestApp();

    const response = await request(app)
      .post('/api/v1/reports')
      .send({ ...validPayload, description: 'a'.repeat(1001) });

    expect(response.status).toBe(400);
  });

  it('rejects unknown fields with 400', async () => {
    const { app } = makeTestApp();

    const response = await request(app)
      .post('/api/v1/reports')
      .send({ ...validPayload, status: 'assigned' });

    expect(response.status).toBe(400);
  });

  it('treats SQL-injection-style description as plain text via parameterized query', async () => {
    const { app, insertReport } = makeTestApp();
    const sqliDescription = "Injured dog'); DROP TABLE animal_reports; --";

    const response = await request(app)
      .post('/api/v1/reports')
      .send({ ...validPayload, description: sqliDescription });

    expect(response.status).toBe(201);
    expect(insertReport).toHaveBeenCalledWith(
      expect.objectContaining({
        description: sqliDescription,
      }),
    );
  });

  it('returns 503 without leaking stack traces or SQL when database fails', async () => {
    const failingInsert = vi
      .fn()
      .mockRejectedValue(new Error('ERROR: relation "animal_reports" does not exist at INSERT INTO...'));
    const { app } = makeTestApp(failingInsert);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).post('/api/v1/reports').send(validPayload);
    const rawBody = JSON.stringify(response.body);

    expect(response.status).toBe(503);
    expect(response.body.error).toContain('try again');
    expect(response.body.error).toContain('veterinary hospital or animal helpline');
    expect(rawBody).not.toContain('INSERT INTO');
    expect(rawBody).not.toContain('animal_reports');
    expect(rawBody).not.toContain('stack');

    // Ensure phone/description/coordinates were not logged
    const logged = JSON.stringify(errorSpy.mock.calls);
    expect(logged).not.toContain('98765');
    expect(logged).not.toContain('12.9716');
    errorSpy.mockRestore();
  });
});
