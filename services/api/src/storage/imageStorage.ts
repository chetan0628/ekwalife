import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Storage abstraction so local disk can later be swapped for S3 or Supabase Storage
 * without changing route handlers or tests.
 */
export interface ImageStorage {
  save(storageKey: string, data: Buffer): Promise<void>;
  remove(storageKey: string): Promise<void>;
}

/**
 * Stores uploaded images in a private directory OUTSIDE any public or static folder.
 */
export class LocalDiskImageStorage implements ImageStorage {
  private readonly baseDir: string;

  constructor(baseDir = path.resolve(process.cwd(), 'private_uploads')) {
    this.baseDir = baseDir;
  }

  async save(storageKey: string, data: Buffer): Promise<void> {
    const safeKey = path.basename(storageKey);
    await fs.mkdir(this.baseDir, { recursive: true });
    await fs.writeFile(path.join(this.baseDir, safeKey), data);
  }

  async remove(storageKey: string): Promise<void> {
    const safeKey = path.basename(storageKey);
    await fs.rm(path.join(this.baseDir, safeKey), { force: true });
  }
}
