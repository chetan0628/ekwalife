import { Pool } from 'pg';
import { AllowedImageMime } from '../lib/imageProcessor';

export interface ReportTokenRecord {
  id: string;
  upload_token_hash: string | null;
}

export interface NewAnimalImageRecord {
  reportId: string;
  storageKey: string;
  mimeType: AllowedImageMime;
  sizeBytes: number;
}

export interface SavedAnimalImage {
  id: string;
  mime_type: AllowedImageMime;
  size_bytes: number;
}

export interface ImageRepository {
  findReportTokenHash(reportId: string): Promise<ReportTokenRecord | null>;
  countImagesForReport(reportId: string): Promise<number>;
  insertImages(records: NewAnimalImageRecord[]): Promise<SavedAnimalImage[]>;
}

/**
 * Parameterized SQL repository for animal_images and report upload token verification.
 */
export function createImageRepository(pool: Pool): ImageRepository {
  return {
    async findReportTokenHash(reportId: string): Promise<ReportTokenRecord | null> {
      const res = await pool.query<ReportTokenRecord>(
        'SELECT id, upload_token_hash FROM animal_reports WHERE id = $1',
        [reportId],
      );
      return res.rows[0] ?? null;
    },

    async countImagesForReport(reportId: string): Promise<number> {
      const res = await pool.query<{ count: string }>(
        'SELECT COUNT(*)::text AS count FROM animal_images WHERE report_id = $1',
        [reportId],
      );
      return Number(res.rows[0]?.count ?? 0);
    },

    async insertImages(records: NewAnimalImageRecord[]): Promise<SavedAnimalImage[]> {
      const saved: SavedAnimalImage[] = [];
      for (const rec of records) {
        const res = await pool.query<SavedAnimalImage>(
          `INSERT INTO animal_images (report_id, storage_key, mime_type, size_bytes)
           VALUES ($1, $2, $3, $4)
           RETURNING id, mime_type, size_bytes`,
          [rec.reportId, rec.storageKey, rec.mimeType, rec.sizeBytes],
        );
        if (res.rows[0]) {
          saved.push(res.rows[0]);
        }
      }
      return saved;
    },
  };
}
