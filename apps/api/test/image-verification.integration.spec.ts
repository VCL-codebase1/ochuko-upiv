import { createHash, randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { readConfig } from '../src/config/config';
import { Database } from '../src/database/database.module';

function url(name: string): string {
  const value = process.env[name];
  if (!value || new URL(value).pathname !== '/ochuko_test')
    throw new Error('Image verification tests require ochuko_test');
  return value;
}

const keys: [string, string] = [
  `image-verify-${randomUUID()}`,
  `image-verify-${randomUUID()}`,
];
const document = randomUUID();
let owner: Client;
let database: Database;

async function call(key: string, body: unknown) {
  const hash = createHash('sha256').update(JSON.stringify(body)).digest();
  return database.transaction((client) =>
    client.query('SELECT ochuko.verify_image_request($1,$2,$3,$4)', [
      key,
      hash,
      document,
      'en',
    ]),
  );
}

beforeAll(async () => {
  owner = new Client({ connectionString: url('TEST_DATABASE_URL') });
  await owner.connect();
  database = new Database(
    readConfig({
      NODE_ENV: 'test',
      DATABASE_URL: url('TEST_RUNTIME_DATABASE_URL'),
    }),
  );
  await database.assertReady();
});
afterAll(async () => {
  await database?.onModuleDestroy();
  if (owner) {
    await owner.query(
      'DELETE FROM ochuko.idempotency_records WHERE idempotency_key=ANY($1::text[])',
      [keys],
    );
    await owner.end();
  }
});

it('records one idempotent request and rejects key reuse with a different body', async () => {
  const body = { documentId: document, locale: 'en' };
  await call(keys[0], body);
  await call(keys[0], body);
  const stored = await owner.query(
    'SELECT response_status,response_body,state FROM ochuko.idempotency_records WHERE idempotency_key=$1',
    [keys[0]],
  );
  expect(stored.rows).toHaveLength(1);
  expect(stored.rows[0]).toMatchObject({
    response_status: 503,
    state: 'completed',
    response_body: { status: 'verification_unavailable' },
  });
  await expect(
    call(keys[0], { documentId: document, locale: 'yo' }),
  ).rejects.toMatchObject({
    code: '23P01',
  });
});

it('rejects invalid keys, digests, documents and locales', async () => {
  await expect(
    database.transaction((client) =>
      client.query('SELECT ochuko.verify_image_request($1,$2,$3,$4)', [
        'short',
        Buffer.alloc(32),
        document,
        'en',
      ]),
    ),
  ).rejects.toMatchObject({ code: '22023' });
  await expect(
    database.transaction((client) =>
      client.query('SELECT ochuko.verify_image_request($1,$2,$3,$4)', [
        keys[1],
        Buffer.alloc(8),
        document,
        'en',
      ]),
    ),
  ).rejects.toMatchObject({ code: '22023' });
  await expect(
    database.transaction((client) =>
      client.query('SELECT ochuko.verify_image_request($1,$2,$3,$4)', [
        keys[1],
        Buffer.alloc(32),
        randomUUID(),
        'fr',
      ]),
    ),
  ).rejects.toMatchObject({ code: '22023' });
});

it('does not expose idempotency tables to the runtime role', async () => {
  await expect(
    database.transaction((client) =>
      client.query('SELECT * FROM ochuko.idempotency_records'),
    ),
  ).rejects.toBeDefined();
});
