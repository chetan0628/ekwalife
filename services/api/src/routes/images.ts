import crypto from 'node:crypto';
import { NextFunction, Request, Response, Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { ProcessedImage, sanitizeAndReencodeImage } from '../lib/imageProcessor';
import { safeCompareTokenHash } from '../lib/tokens';
import { ImageRepository } from '../repositories/images';
import { ImageStorage } from '../storage/imageStorage';

export const MAX_IMAGES_PER_REPORT = 3;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const uuidSchema = z.string().uuid();

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_BYTES,
    files: MAX_IMAGES_PER_REPORT,
  },
});

export type ImageProcessor = (rawBuffer: Buffer) => Promise<ProcessedImage>;
export type OnImagesUploadedHook = (input: {
  reportId: string;
  images: Array<{ id: string; buffer: Buffer; mimeType: string }>;
}) => Promise<void>;

/**
 * POST /api/v1/reports/:id/images
 * Verifies one-time upload token, validates magic bytes, strips EXIF via sharp,
 * stores files outside public web root, and cleans up storage if DB insert fails.
 */
export function createImagesRouter(deps: {
  imageRepo: ImageRepository;
  storage: ImageStorage;
  processImage?: ImageProcessor;
  onImagesUploaded?: OnImagesUploadedHook;
}): Router {
  const router = Router();
  const processImage = deps.processImage ?? sanitizeAndReencodeImage;

  router.post(
    '/reports/:id/images',
    (req: Request, res: Response, next: NextFunction) => {
      uploadMiddleware.array('images', MAX_IMAGES_PER_REPORT)(req, res, (err: unknown) => {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            res.status(400).json({ error: 'Each image must be 5 MB or smaller.' });
            return;
          }
          if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
            res.status(400).json({ error: 'You can attach up to 3 images per report.' });
            return;
          }
          res.status(400).json({ error: 'Invalid image upload request.' });
          return;
        }
        if (err) {
          res.status(400).json({ error: 'Invalid image upload request.' });
          return;
        }
        next();
      });
    },
    async (req: Request, res: Response) => {
      const idParsed = uuidSchema.safeParse(req.params.id);
      if (!idParsed.success) {
        res.status(400).json({ error: 'Invalid report id.' });
        return;
      }
      const reportId = idParsed.data;

      const rawToken = req.header('x-upload-token') ?? '';
      let reportRecord: Awaited<ReturnType<ImageRepository['findReportTokenHash']>>;
      try {
        reportRecord = await deps.imageRepo.findReportTokenHash(reportId);
      } catch {
        res.status(503).json({ error: 'Image upload service is temporarily unavailable.' });
        return;
      }

      if (
        !reportRecord ||
        !reportRecord.upload_token_hash ||
        !safeCompareTokenHash(rawToken, reportRecord.upload_token_hash)
      ) {
        res.status(403).json({ error: 'Invalid or missing upload token.' });
        return;
      }

      const files = Array.isArray(req.files) ? req.files : [];
      if (files.length === 0) {
        res.status(400).json({ error: 'Please attach at least one JPEG, PNG, or WebP image.' });
        return;
      }

      let existingCount = 0;
      try {
        existingCount = await deps.imageRepo.countImagesForReport(reportId);
      } catch {
        res.status(503).json({ error: 'Image upload service is temporarily unavailable.' });
        return;
      }

      if (existingCount + files.length > MAX_IMAGES_PER_REPORT) {
        res.status(400).json({ error: 'Maximum of 3 images per report exceeded.' });
        return;
      }

      const processedItems: Array<{ storageKey: string; processed: ProcessedImage }> = [];
      try {
        for (const file of files) {
          const processed = await processImage(file.buffer);
          const storageKey = `${crypto.randomUUID()}.${processed.extension}`;
          processedItems.push({ storageKey, processed });
        }
      } catch {
        res.status(400).json({ error: 'Only valid JPEG, PNG, or WebP images are allowed.' });
        return;
      }

      const savedKeys: string[] = [];
      try {
        for (const item of processedItems) {
          await deps.storage.save(item.storageKey, item.processed.buffer);
          savedKeys.push(item.storageKey);
        }

        const savedRows = await deps.imageRepo.insertImages(
          processedItems.map((item) => ({
            reportId,
            storageKey: item.storageKey,
            mimeType: item.processed.mimeType,
            sizeBytes: item.processed.buffer.length,
          })),
        );

        res.status(201).json({
          uploaded: savedRows.length,
          images: savedRows.map((row) => ({
            id: row.id,
            mime_type: row.mime_type,
            size_bytes: row.size_bytes,
          })),
        });

        // Optional fire-and-forget advisory AI call after 201 is sent.
        if (deps.onImagesUploaded) {
          void deps
            .onImagesUploaded({
              reportId,
              images: processedItems.map((item, idx) => ({
                id: savedRows[idx]?.id ?? '',
                buffer: item.processed.buffer,
                mimeType: item.processed.mimeType,
              })),
            })
            .catch(() => {
              // AI failures never affect the user or dispatch.
            });
        }
      } catch {
        // Clean up any written files if storage or database insert fails.
        await Promise.allSettled(savedKeys.map((key) => deps.storage.remove(key)));
        res.status(503).json({ error: 'Could not save images right now. Your report was still received.' });
      }
    },
  );

  return router;
}
