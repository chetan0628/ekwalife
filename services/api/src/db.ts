import { Pool } from 'pg';

/**
 * Creates a single PostgreSQL connection pool with conservative limits.
 * Never logs the connection string or credentials.
 */
export function createDbPool(connectionString: string): Pool {
  const pool = new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 2_000,
  });

  // Handle idle client errors so a dropped DB connection never crashes the process.
  pool.on('error', (err: Error & { code?: string }) => {
    console.error('[db] Unexpected idle client error', { code: err.code ?? 'UNKNOWN' });
  });

  return pool;
}

/**
 * Runs a lightweight connectivity check (`SELECT 1`) with a short timeout.
 * Returns true if the database responds in time, false otherwise.
 */
export async function checkDatabaseHealth(pool: Pool, timeoutMs = 2_000): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const queryPromise = pool.query('SELECT 1').then(() => true);
    const timeoutPromise = new Promise<false>((resolve) => {
      timer = setTimeout(() => resolve(false), timeoutMs);
    });

    return await Promise.race([queryPromise, timeoutPromise]);
  } catch {
    return false;
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}
