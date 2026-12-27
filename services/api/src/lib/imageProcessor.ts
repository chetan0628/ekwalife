import sharp from 'sharp';

export type AllowedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

export interface ProcessedImage {
  buffer: Buffer;
  mimeType: AllowedImageMime;
  extension: 'jpg' | 'png' | 'webp';
}

/**
 * Detects true image format from leading magic bytes (never trusts filename or Content-Type).
 */
export function detectImageMimeByMagicBytes(buf: Buffer): AllowedImageMime | null {
  if (buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: "RIFF" .... "WEBP"
  const riff = buf.subarray(0, 4).toString('ascii');
  const webp = buf.subarray(8, 12).toString('ascii');
  if (riff === 'RIFF' && webp === 'WEBP') {
    return 'image/webp';
  }

  return null;
}

/**
 * Verifies magic bytes and re-encodes the image via sharp to strip EXIF (including GPS)
 * and any hidden trailing payloads.
 */
export async function sanitizeAndReencodeImage(rawBuffer: Buffer): Promise<ProcessedImage> {
  const detectedMime = detectImageMimeByMagicBytes(rawBuffer);
  if (!detectedMime) {
    throw new Error('Unsupported or invalid image format');
  }

  // .rotate() applies EXIF orientation before stripping metadata (sharp omits EXIF by default).
  const pipeline = sharp(rawBuffer).rotate();

  if (detectedMime === 'image/jpeg') {
    const buffer = await pipeline.jpeg({ quality: 85 }).toBuffer();
    return { buffer, mimeType: 'image/jpeg', extension: 'jpg' };
  }

  if (detectedMime === 'image/png') {
    const buffer = await pipeline.png().toBuffer();
    return { buffer, mimeType: 'image/png', extension: 'png' };
  }

  const buffer = await pipeline.webp({ quality: 85 }).toBuffer();
  return { buffer, mimeType: 'image/webp', extension: 'webp' };
}
