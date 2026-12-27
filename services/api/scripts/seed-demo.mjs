import { console } from 'node:console';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const action = process.argv[2];
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error('[seed] DATABASE_URL is required.');
  process.exit(1);
}

const pool = new Pool({ connectionString: databaseUrl });

async function main() {
  if (action === 'up') {
    const sqlPath = path.resolve(__dirname, '../../../database/seeds/001_demo_organizations.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    await pool.query('DELETE FROM organizations WHERE is_demo = true');
    await pool.query(sql);
    console.log('[seed] Demo organizations seeded.');
  } else if (action === 'down') {
    await pool.query('DELETE FROM organizations WHERE is_demo = true');
    console.log('[seed] Demo organizations removed.');
  } else {
    console.error('[seed] Usage: node seed-demo.mjs <up|down>');
    process.exitCode = 1;
  }
}

main()
  .catch((err) => {
    console.error('[seed] Failed:', err instanceof Error ? err.code ?? 'ERROR' : 'ERROR');
    process.exitCode = 1;
  })
  .finally(() => pool.end());
