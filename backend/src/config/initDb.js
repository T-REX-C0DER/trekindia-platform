import { readdir, readFile } from 'node:fs/promises';
import { getClient } from './database.js';

// Never replay the one-off cleanup of specific accounts from the original development DB.
const manualOnly = new Set(['009_clean_test_and_dummy_data.sql']);

export async function runMigrations() {
  const dir = new URL('../migrations/', import.meta.url);
  const files = (await readdir(dir)).filter(name => /^\d+_.*\.sql$/.test(name) && !manualOnly.has(name)).sort();
  const client = await getClient();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('trekindia_migrations'))");
    await client.query(`CREATE TABLE IF NOT EXISTS trek_schema_migrations (
      filename TEXT PRIMARY KEY, applied_at TIMESTAMPTZ DEFAULT now()
    )`);
    const applied = await client.query('SELECT filename FROM trek_schema_migrations');
    const done = new Set(applied.rows.map(row => row.filename));
    for (const file of files) {
      if (done.has(file)) continue;
      await client.query(await readFile(new URL(file, dir), 'utf8'));
      await client.query('INSERT INTO trek_schema_migrations (filename) VALUES ($1)', [file]);
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
