// Run a command with a fresh local database. Only copy the schema and public catalog.
import 'dotenv/config';
import pg from 'pg';
import { randomBytes } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import path from 'node:path';
import { existsSync } from 'node:fs';

const host = process.env.DB_HOST || 'localhost';
if (!['localhost', '127.0.0.1', '::1'].includes(host)) throw new Error('Tests require local PostgreSQL');
const db = 'trekindia_test_' + randomBytes(8).toString('hex');
const user = process.env.DB_USER || 'postgres';
const database = process.env.DB_NAME || 'trekindia';
const port = process.env.DB_PORT || '5432';
const password = process.env.DB_PASSWORD;
const admin = new pg.Client({ host, user, database, port, password });
const windowsBin = 'C:/Program Files/PostgreSQL/18/bin';
const bin = process.env.PG_BIN || (existsSync(windowsBin) ? windowsBin : '');
const env = { ...process.env, PGPASSWORD: password, PGUSER: user, PGHOST: host, PGPORT: port };
const tables = ['states', 'districts', 'treks', 'trek_locations', 'trek_companies', 'trek_gear_products', 'trek_tags', 'trek_name_aliases'];
function dump(...args) {
  return execFileSync(path.join(bin, 'pg_dump'), ['-w', '--no-owner', '--no-acl', ...args, database],
    { env, maxBuffer: 32 * 1024 * 1024 });
}
function restore(input) {
  execFileSync(path.join(bin, 'psql'), ['-Xwq', '-v', 'ON_ERROR_STOP=1', '-d', db], { env, input });
}

await admin.connect();
try {
  await admin.query('CREATE DATABASE ' + db);
  try {
    restore(dump('--section=pre-data'));
    restore(dump('--data-only', ...tables.map(t => '--table=public.' + t)));
    restore(dump('--section=post-data'));
    const target = new pg.Client({ host, user, database: db, port, password });
    await target.connect();
    try {
      const { rows } = await admin.query(`SELECT trek_id, image_url, embedding FROM trek_image_embeddings
        WHERE source_type='official_catalog' AND is_active AND post_id IS NULL AND dimensions=576`);
      for (const row of rows) {
        await target.query('INSERT INTO trek_visual_embeddings (trek_id, image_url, embedding) VALUES ($1,$2,$3)',
          [row.trek_id, row.image_url, row.embedding]);
      }
    } finally { await target.end(); }
    console.log('Isolated database ready', db);
    const child = spawn(process.execPath, process.argv.slice(2), {
      stdio: 'inherit',
      env: { ...process.env, DB_NAME: db, SESSION_SECRET: randomBytes(48).toString('hex'),
        HOST: '127.0.0.1', PORT: '5179', CLIENT_URL: 'http://127.0.0.1:5179',
        NODE_ENV: 'test', SMTP_URL: '', SMTP_FROM: '', GEMINI_API_KEY: '', OPENAI_API_KEY: '', AI_PROVIDER: 'local', PYTHON_AI_URL: 'http://127.0.0.1:1', KAFKA_BOOTSTRAP_SERVERS: '127.0.0.1:1', PYTHONDONTWRITEBYTECODE: '1' }
    });
    process.once('SIGINT', () => child.kill());
    process.exitCode = await new Promise(resolve => child.once('exit', code => resolve(code ?? 1)));
  } finally {
    await admin.query('DROP DATABASE ' + db);
  }
} finally {
  await admin.end();
}
