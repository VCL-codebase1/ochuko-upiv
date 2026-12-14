import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import request from 'supertest';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from '../src/app.module';
import { CONFIG, readConfig } from '../src/config/config';
import { setUpHttp } from '../src/setup';

const path = '/v1/public/safety-alerts';
const authorities = [randomUUID(), randomUUID()];
let owner: Client;
let runtime: Client;
let app: NestExpressApplication;
function url(name: string) {
  const value = process.env[name];
  if (!value || new URL(value).pathname !== '/ochuko_test')
    throw new Error('Safety fixtures require isolated ochuko_test');
  return value;
}
async function alert(
  status = 'published',
  effective = '-1 day',
  expires: string | null = null,
  authority = authorities[0],
) {
  const id = randomUUID();
  await owner.query(
    `INSERT INTO ochuko.safety_alerts
  (id,authority_id,title,message,severity,status,effective_at,expires_at,evidence_document_ids)
  VALUES ($1,$2,'TEST FIXTURE ONLY','Synthetic warning - not an official safety alert','critical',$3,now()+$4::interval,
  CASE WHEN $5::text IS NULL THEN NULL ELSE now()+$5::interval END,$6::uuid[])`,
    [id, authority, status, effective, expires, [randomUUID()]],
  );
  return id;
}
async function cleanAlerts() {
  await owner.query(
    'DELETE FROM ochuko.safety_alerts WHERE authority_id=ANY($1::uuid[])',
    [authorities],
  );
}
beforeAll(async () => {
  owner = new Client({ connectionString: url('TEST_DATABASE_URL') });
  runtime = new Client({ connectionString: url('TEST_RUNTIME_DATABASE_URL') });
  await owner.connect();
  await runtime.connect();
  const initial = await owner.query(
    'SELECT count(*)::int AS count FROM ochuko.safety_alerts',
  );
  if (initial.rows[0].count !== 0)
    throw new Error('Disposable safety test table must start empty');
  for (const id of authorities)
    await owner.query(
      "INSERT INTO ochuko.regulatory_agencies(id,code,name,status) VALUES ($1,$2,'TEST FIXTURE AGENCY','verified')",
      [id, 'safety-test-' + id],
    );
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(CONFIG)
    .useValue(
      readConfig({
        NODE_ENV: 'test',
        DATABASE_URL: url('TEST_RUNTIME_DATABASE_URL'),
      }),
    )
    .compile();
  app = module.createNestApplication<NestExpressApplication>({ logger: false });
  setUpHttp(app);
  await app.init();
});
beforeEach(async () => {
  await cleanAlerts();
});
afterAll(async () => {
  await app?.close();
  if (owner) {
    await cleanAlerts();
    await owner.query(
      'DELETE FROM ochuko.regulatory_agencies WHERE id=ANY($1::uuid[])',
      [authorities],
    );
    await owner.end();
  }
  await runtime?.end();
});
it('starts empty and never seeds official production warnings', async () => {
  const response = await request(app.getHttpServer()).get(path).expect(200);
  expect(response.body).toEqual({
    items: [],
    page: { limit: 20, hasMore: false },
  });
});
it('selects only published, effective and unexpired alerts without private evidence', async () => {
  const forever = await alert();
  const finite = await alert('published', '0 seconds', '1 day');
  await alert('draft');
  await alert('withdrawn');
  await alert('expired');
  await alert('published', '1 day');
  await alert('published', '-1 day', '0 seconds');
  const response = await request(app.getHttpServer()).get(path).expect(200);
  expect(response.body.items.map((r: { id: string }) => r.id)).toEqual(
    [forever, finite].sort(),
  );
  expect(
    response.body.items.every(
      (r: { status: string }) => r.status === 'published',
    ),
  ).toBe(true);
  expect(
    response.body.items.find((r: { id: string }) => r.id === forever).details
      .expiresAt,
  ).toBeNull();
  expect(JSON.stringify(response.body)).not.toMatch(
    /evidence|scope|TEST FIXTURE AGENCY/,
  );
});
it('paginates deterministically through the full collection without duplicates or gaps', async () => {
  const ids = [];
  for (let i = 0; i < 5; i++) ids.push(await alert());
  const seen: string[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 3; page++) {
    const response = await request(app.getHttpServer())
      .get(path)
      .query({ limit: 2, ...(cursor ? { cursor } : {}) })
      .expect(200);
    seen.push(...response.body.items.map((r: { id: string }) => r.id));
    expect(response.body.page.hasMore).toBe(page < 2);
    cursor = response.body.page.nextCursor;
  }
  expect(seen).toEqual(ids.sort());
  expect(cursor).toBeUndefined();
  const afterAll = Buffer.from(
    JSON.stringify({ v: 1, after: 'ffffffff-ffff-4fff-bfff-ffffffffffff' }),
  ).toString('base64url');
  const empty = await request(app.getHttpServer())
    .get(path)
    .query({ cursor: afterAll })
    .expect(200);
  expect(empty.body.items).toEqual([]);
  expect(empty.body.page.hasMore).toBe(false);
});
it('continues after an alert used as a cursor is withdrawn', async () => {
  const ids = [];
  for (let i = 0; i < 3; i++) ids.push(await alert());
  ids.sort();
  const first = await request(app.getHttpServer())
    .get(path + '?limit=1')
    .expect(200);
  await owner.query(
    "UPDATE ochuko.safety_alerts SET status='withdrawn' WHERE id=$1",
    [ids[0]],
  );
  const next = await request(app.getHttpServer())
    .get(path)
    .query({ limit: 2, cursor: first.body.page.nextCursor })
    .expect(200);
  expect(next.body.items.map((r: { id: string }) => r.id)).toEqual(
    ids.slice(1),
  );
  expect(next.body.page.hasMore).toBe(false);
});
it('keeps published warnings visible across agencies when an agency account is suspended', async () => {
  const ids = [
    await alert(),
    await alert('published', '-1 day', null, authorities[1]),
  ].sort();
  await owner.query(
    "UPDATE ochuko.regulatory_agencies SET status='suspended' WHERE id=$1",
    [authorities[1]],
  );
  const response = await request(app.getHttpServer()).get(path).expect(200);
  expect(response.body.items.map((r: { id: string }) => r.id)).toEqual(ids);
});
it('honors the 100-item maximum with one lookahead row and a terminal continuation', async () => {
  await owner.query(
    `INSERT INTO ochuko.safety_alerts(authority_id,title,message,severity,status,effective_at)
  SELECT $1,'TEST FIXTURE ONLY','Synthetic warning only','info','published',now()-interval '1 day' FROM generate_series(1,101)`,
    [authorities[0]],
  );
  const response = await request(app.getHttpServer())
    .get(path + '?limit=100')
    .expect(200);
  expect(response.body.items).toHaveLength(100);
  expect(response.body.page.hasMore).toBe(true);
  const next = await request(app.getHttpServer())
    .get(path)
    .query({ limit: 100, cursor: response.body.page.nextCursor })
    .expect(200);
  expect(next.body.items).toHaveLength(1);
  expect(next.body.page.hasMore).toBe(false);
  const all = [...response.body.items, ...next.body.items].map(
    (r: { id: string }) => r.id,
  );
  expect(new Set(all).size).toBe(101);
});
it('allows runtime reads of the public view but denies raw alerts, evidence, scopes and writes', async () => {
  await alert();
  expect(
    (await runtime.query('SELECT * FROM ochuko.public_safety_alerts')).rows,
  ).toHaveLength(1);
  for (const sql of [
    'SELECT * FROM ochuko.safety_alerts',
    'SELECT * FROM ochuko.safety_alert_scopes',
    "UPDATE ochuko.safety_alerts SET status='published'",
    'TRUNCATE ochuko.safety_alerts',
  ]) {
    await expect(runtime.query(sql)).rejects.toMatchObject({ code: '42501' });
  }
  await expect(
    runtime.query(
      'SELECT evidence_document_ids FROM ochuko.public_safety_alerts',
    ),
  ).rejects.toBeDefined();
  await expect(
    runtime.query("UPDATE ochuko.public_safety_alerts SET title='tampered'"),
  ).rejects.toBeDefined();
});
