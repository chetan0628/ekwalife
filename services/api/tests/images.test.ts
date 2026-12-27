import request from 'supertest';
import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { sanitizeAndReencodeImage } from '../src/lib/imageProcessor';
import { hashToken } from '../src/lib/tokens';
import { ImageRepository } from '../src/repositories/images';
import { ImageStorage } from '../src/storage/imageStorage';

const REPORT_ID = '11111111-1111-4111-8111-111111111111';
const VALID_TOKEN = 'valid-one-time-token-123';

function makeImageTestApp(overrides?: {
  imageRepo?: Partial<ImageRepository>;
  storage?: Partial<ImageStorage>;
}) {
  const imageRepo: ImageRepository = {
    findReportTokenHash: vi.fn().mockResolvedValue({
      id: REPORT_ID,
      upload_token_hash: hashToken(VALID_TOKEN),
    }),
    countImagesForReport: vi.fn().mockResolvedValue(0),
    insertImages: vi.fn().mockResolvedValue([
      { id: '22222222-2222-4222-8222-222222222222', mime_type: 'image/png', size_bytes: 120 },
    ]),
    ...overrides?.imageRepo,
  };

  const storage: ImageStorage = {
    save: vi.fn().mockResolvedValue(undefined),
    remove: vi.fn().mockResolvedValue(undefined),
    ...overrides?.storage,
  };

  const app = createApp({
    checkDb: async () => true,
    insertReport: vi.fn().mockResolvedValue({
      id: REPORT_ID,
      status: 'submitted',
      upload_token: VALID_TOKEN,
    }),
    imageRepo,
    imageStorage: storage,
  });

  return { app, imageRepo, storage };
}

describe('POST /api/v1/reports/:id/images', () => {
  it('rejects a non-image file disguised with a .jpg filename', async () => {
    const { app } = makeImageTestApp();
    const fakeExe = Buffer.from('MZ_THIS_IS_NOT_A_JPEG_FILE_AT_ALL');

    const res = await request(app)
      .post(`/api/v1/reports/${REPORT_ID}/images`)
      .set('x-upload-token', VALID_TOKEN)
      .attach('images', fakeExe, 'innocent.jpg');

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/jpeg, png, or webp/i);
  });

  it('rejects oversized files (> 5 MB)', async () => {
    const { app } = makeImageTestApp();
    const bigBuffer = Buffer.alloc(5 * 1024 * 1024 + 100, 0xff);

    const res = await request(app)
      .post(`/api/v1/reports/${REPORT_ID}/images`)
      .set('x-upload-token', VALID_TOKEN)
      .attach('images', bigBuffer, 'huge.jpg');

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/5 mb/i);
  });

  it('rejects more than 3 files in a single upload', async () => {
    const { app } = makeImageTestApp();
    const pngBuf = await sharp({
      create: { width: 4, height: 4, channels: 3, background: { r: 10, g: 100, b: 50 } },
    })
      .png()
      .toBuffer();

    const res = await request(app)
      .post(`/api/v1/reports/${REPORT_ID}/images`)
      .set('x-upload-token', VALID_TOKEN)
      .attach('images', pngBuf, '1.png')
      .attach('images', pngBuf, '2.png')
      .attach('images', pngBuf, '3.png')
      .attach('images', pngBuf, '4.png');

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/up to 3/i);
  });

  it('rejects an invalid or missing upload token', async () => {
    const { app } = makeImageTestApp();
    const pngBuf = await sharp({
      create: { width: 4, height: 4, channels: 3, background: { r: 10, g: 100, b: 50 } },
    })
      .png()
      .toBuffer();

    const res = await request(app)
      .post(`/api/v1/reports/${REPORT_ID}/images`)
      .set('x-upload-token', 'wrong-token')
      .attach('images', pngBuf, 'photo.png');

    expect(res.status).toBe(403);
  });

  it('strips EXIF metadata (including GPS/description) when re-encoding with sharp', async () => {
    const jpegWithExif = await sharp({
      create: { width: 8, height: 8, channels: 3, background: { r: 20, g: 120, b: 40 } },
    })
      .withMetadata({
        exif: {
          IFD0: { ImageDescription: 'SENSITIVE_GPS_EXIF_MARKER' },
        },
      })
      .jpeg()
      .toBuffer();

    expect(jpegWithExif.toString('latin1')).toContain('SENSITIVE_GPS_EXIF_MARKER');

    const sanitized = await sanitizeAndReencodeImage(jpegWithExif);
    expect(sanitized.mimeType).toBe('image/jpeg');
    expect(sanitized.buffer.toString('latin1')).not.toContain('SENSITIVE_GPS_EXIF_MARKER');

    const meta = await sharp(sanitized.buffer).metadata();
    expect(meta.exif).toBeUndefined();
  });

  it('cleans up stored files if database insert fails, and report creation still succeeds independently', async () => {
    const { app, storage } = makeImageTestApp({
      imageRepo: {
        insertImages: vi.fn().mockRejectedValue(new Error('DB insert failed')),
      },
    });

    const reportRes = await request(app).post('/api/v1/reports').send({
      category: 'dog_cat',
      description: 'Injured dog near bus stand',
      latitude: 12.9716,
      longitude: 77.5946,
    });
    expect(reportRes.status).toBe(201);
    expect(reportRes.body.upload_token).toBe(VALID_TOKEN);

    const pngBuf = await sharp({
      create: { width: 4, height: 4, channels: 3, background: { r: 10, g: 100, b: 50 } },
    })
      .png()
      .toBuffer();

    const imgRes = await request(app)
      .post(`/api/v1/reports/${REPORT_ID}/images`)
      .set('x-upload-token', VALID_TOKEN)
      .attach('images', pngBuf, 'photo.png');

    expect(imgRes.status).toBe(503);
    expect(imgRes.body.error).toContain('report was still received');
    expect(storage.save).toHaveBeenCalledTimes(1);
    expect(storage.remove).toHaveBeenCalledTimes(1);
  });
});
