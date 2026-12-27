import crypto from 'node:crypto';

/**
 * Generates a cryptographically random URL-safe token.
 */
export function generateOneTimeToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

/**
 * Hashes a token with SHA-256 so raw tokens are never stored in the database.
 */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

/**
 * Constant-time comparison between a raw provided token and a stored SHA-256 hex hash.
 */
export function safeCompareTokenHash(providedToken: string, storedHexHash: string): boolean {
  if (!providedToken || !storedHexHash) {
    return false;
  }

  const providedHashBuf = Buffer.from(hashToken(providedToken), 'hex');
  const storedHashBuf = Buffer.from(storedHexHash, 'hex');

  if (providedHashBuf.length !== storedHashBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(providedHashBuf, storedHashBuf);
}
