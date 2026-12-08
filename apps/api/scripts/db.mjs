import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import pg from 'pg';

const command = process.argv[2];
const test = process.argv[3] === '--test';
if (
  !['migrate', 'seed', 'ready'].includes(command) ||
  (test && command !== 'migrate')
) {
  throw new Error('Usage: db.mjs migrate [--test] | seed | ready');
}

const variable = test
  ? 'TEST_DATABASE_URL'
  : command === 'ready'
    ? 'DATABASE_URL'
    : 'MIGRATION_DATABASE_URL';
const connectionString = process.env[variable];
if (!connectionString) throw new Error(`${variable} is required`);
const database = decodeURIComponent(
  new URL(connectionString).pathname.slice(1),
);
if (test && database !== 'ochuko_test')
  throw new Error('Test migrations require ochuko_test');
if (
  command === 'seed' &&
  (process.env.NODE_ENV !== 'development' || database !== 'ochuko')
) {
  throw new Error(
    'Seed requires NODE_ENV=development and the ochuko development database',
  );
}

const directory = new URL(
  '../../../infrastructure/database/migrations/',
  import.meta.url,
);
const client = new pg.Client({
  connectionString,
  connectionTimeoutMillis: 3000,
  query_timeout: 30000,
});
const ledger = 'ochuko_migrations.applied';

async function migrate() {
  await client.query('BEGIN');
  try {
    await client.query('SELECT pg_advisory_xact_lock(903918821)');
    await client.query(`CREATE SCHEMA IF NOT EXISTS ochuko_migrations;
      CREATE TABLE IF NOT EXISTS ${ledger} (
        name text PRIMARY KEY, sha256 text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now()
      );
      GRANT USAGE ON SCHEMA ochuko_migrations TO ochuko_app;
      GRANT SELECT ON ${ledger} TO ochuko_app;`);
    const files = (await readdir(directory))
      .filter((file) => /^\d{3}_[a-z_]+\.sql$/.test(file))
      .sort();
    if (!files.length) throw new Error('No migration files found');
    const applied = await client.query(
      `SELECT name, sha256 FROM ${ledger} ORDER BY name`,
    );
    for (const [index, row] of applied.rows.entries()) {
      if (files[index] !== row.name)
        throw new Error(`Migration history diverged at ${row.name}`);
    }
    for (const [index, file] of files.entries()) {
      const source = await readFile(new URL(file, directory), 'utf8');
      const checksum = createHash('sha256').update(source).digest('hex');
      const previous = applied.rows[index];
      if (previous) {
        if (previous.sha256 !== checksum)
          throw new Error(`Migration checksum changed: ${file}`);
        continue;
      }
      // Upstream 001 has outer transaction markers. The ledger and DDL share this transaction.
      const sql =
        file === '001_initial_schema.sql'
          ? source.replace(/^BEGIN;\s*$/m, '').replace(/^COMMIT;\s*$/m, '')
          : source;
      await client.query(sql);
      await client.query(
        `INSERT INTO ${ledger}(name, sha256) VALUES ($1, $2)`,
        [file, checksum],
      );
      console.log(`Applied ${file}`);
    }
    await client.query('COMMIT');
    console.log('Migration history is current');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}

try {
  await client.connect();
  if (command === 'migrate') await migrate();
  if (command === 'seed') {
    await client.query(
      'INSERT INTO ochuko.product_categories(code, name) VALUES (\'dev-fixture\', \'{"en":"Development fixture"}\') ON CONFLICT (code) DO NOTHING',
    );
    console.log('Development fixture category is present');
  }
  if (command === 'ready') {
    const files = (await readdir(directory))
      .filter((file) => /^\d{3}_[a-z_]+\.sql$/.test(file))
      .sort();
    const { rows } = await client.query(
      `SELECT name FROM ${ledger} ORDER BY name`,
    );
    if (
      !files.length ||
      rows.length < files.length ||
      files.some((file, index) => file !== rows[index]?.name)
    ) {
      throw new Error('Required migrations are missing');
    }
  }
} catch (error) {
  console.error(`Database ${command} failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
