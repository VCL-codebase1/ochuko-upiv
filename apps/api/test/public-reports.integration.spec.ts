import { createHash, randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { readConfig } from '../src/config/config';
import { Database } from '../src/database/database.module';

function url(name: string): string {
  const value = process.env[name];
  if (!value || new URL(value).pathname !== '/ochuko_test')
    throw new Error('Public report tests require ochuko_test');
  return value;
}

const keys: [string, string] = [
  `integration-report-${randomUUID()}`,
  `integration-report-${randomUUID()}`,
];
let owner: Client;
let database: Database;

async function submit(key: string, body: unknown) {
  return database.transaction(async (client) => {
    const hash = createHash('sha256').update(JSON.stringify(body)).digest();
    const result = await client.query<{ submit_public_report: unknown }>(
      'SELECT ochuko.submit_public_report($1,$2,$3) AS submit_public_report',
      [key, hash, JSON.stringify(body)],
    );
    return result.rows[0]?.submit_public_report;
  });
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
    await owner.query(
      "DELETE FROM ochuko.audit_events WHERE action='report.submitted' AND request_id=ANY($1::text[])",
      [keys],
    );
    await owner.query(
      'DELETE FROM ochuko.investigation_cases WHERE case_reference LIKE $1',
      ['CASE-%'],
    );
    await owner.query(
      "DELETE FROM ochuko.consumer_reports WHERE report_reference LIKE 'RPT-%' AND source_channel='public'",
    );
    await owner.end();
  }
});

it('stores a report, case and audit event through the bounded function only', async () => {
  const body = {
    description: 'Integration fixture report',
    purchaseLocation: 'Test market',
    locationPermissionGranted: false,
  };
  const result = (await submit(keys[0], body)) as {
    reportId: string;
    caseReference: string;
    status: string;
  };
  expect(result.status).toBe('submitted');
  expect(result.caseReference).toMatch(/^CASE-/);
  const report = await owner.query(
    'SELECT report_reference,description,source_channel,status FROM ochuko.consumer_reports WHERE id=$1',
    [result.reportId],
  );
  expect(report.rows[0]).toMatchObject({
    description: 'Integration fixture report',
    source_channel: 'public',
    status: 'submitted',
  });
  const cases = await owner.query(
    'SELECT case_reference,status FROM ochuko.investigation_cases WHERE report_id=$1',
    [result.reportId],
  );
  expect(cases.rows[0]).toMatchObject({
    case_reference: result.caseReference,
    status: 'under_review',
  });
  const audits = await owner.query(
    "SELECT action,request_id FROM ochuko.audit_events WHERE resource_id=$1 AND action='report.submitted'",
    [result.reportId],
  );
  expect(audits.rows[0].request_id).toBe(keys[0]);
});

it('replays the identical request and rejects key reuse with a different body', async () => {
  const first = await submit(keys[1], { description: 'Original fixture' });
  const replay = await submit(keys[1], { description: 'Original fixture' });
  expect(replay).toEqual(first);
  await expect(
    submit(keys[1], { description: 'Different fixture' }),
  ).rejects.toMatchObject({ code: '23P01' });
});

it('rejects invalid keys, digests and descriptions without mutation', async () => {
  await expect(
    database.transaction((client) =>
      client.query('SELECT ochuko.submit_public_report($1,$2,$3)', [
        'short',
        Buffer.alloc(32),
        '{}',
      ]),
    ),
  ).rejects.toMatchObject({ code: '22023' });
  await expect(
    database.transaction((client) =>
      client.query('SELECT ochuko.submit_public_report($1,$2,$3)', [
        `invalid-${randomUUID()}`,
        Buffer.alloc(8),
        '{}',
      ]),
    ),
  ).rejects.toMatchObject({ code: '22023' });
  await expect(
    submit(`invalid-${randomUUID()}`, { description: '   ' }),
  ).rejects.toMatchObject({ code: '22023' });
});

it('keeps report, case, idempotency and audit tables inaccessible to the runtime role', async () => {
  for (const table of [
    'ochuko.consumer_reports',
    'ochuko.investigation_cases',
    'ochuko.idempotency_records',
    'ochuko.audit_events',
  ])
    await expect(
      database.transaction((client) => client.query(`SELECT * FROM ${table}`)),
    ).rejects.toBeDefined();
});
