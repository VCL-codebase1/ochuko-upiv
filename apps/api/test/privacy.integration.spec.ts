import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import request from 'supertest';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from '../src/app.module';
import { CONFIG, readConfig } from '../src/config/config';
import { setUpHttp } from '../src/setup';

const path = '/v1/public/privacy-notice';
let owner: Client;
let runtime: Client;
let app: NestExpressApplication;
function url(name: string) {
  const value = process.env[name];
  if (!value || new URL(value).pathname !== '/ochuko_test')
    throw new Error('Privacy fixtures require isolated ochuko_test');
  return value;
}
async function revision(
  locale: string,
  version: number,
  status = 'published',
  future = false,
) {
  const id = randomUUID();
  await owner.query(
    `INSERT INTO ochuko.privacy_notice_revisions
    (id,locale,version,status,title,body,published_at,approval_reference)
    VALUES ($1,$2,$3,$4,'TEST FIXTURE ONLY','Synthetic privacy copy - not approved for production',now()+$5::interval,'fixture-review')`,
    [id, locale, version, status, future ? '1 day' : '-1 day'],
  );
  return id;
}
beforeAll(async () => {
  owner = new Client({ connectionString: url('TEST_DATABASE_URL') });
  runtime = new Client({ connectionString: url('TEST_RUNTIME_DATABASE_URL') });
  await owner.connect();
  await runtime.connect();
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
  await owner.query('TRUNCATE ochuko.privacy_notice_revisions');
});
afterAll(async () => {
  await app?.close();
  if (owner) {
    await owner.query('TRUNCATE ochuko.privacy_notice_revisions');
    await owner.end();
  }
  await runtime?.end();
});

it('starts unpublished with a generic 404, never invented policy copy', async () => {
  const response = await request(app.getHttpServer()).get(path);
  expect(response.status).toBe(404);
  expect(response.body.code).toBe('not_found');
  expect(response.body.details).toBeUndefined();
});
it('returns only the latest effective publication, excluding draft and scheduled decisions', async () => {
  await revision('en', 1);
  const current = await revision('en', 2);
  await revision('en', 3, 'draft');
  await revision('en', 4, 'published', true);
  await revision('en', 5, 'withdrawn', true);
  const response = await request(app.getHttpServer()).get(path);
  expect(response.status).toBe(200);
  expect(response.body.id).toBe(current);
  expect(response.body.details).toEqual({
    locale: 'en',
    version: 2,
    title: 'TEST FIXTURE ONLY',
    body: 'Synthetic privacy copy - not approved for production',
  });
  expect(JSON.stringify(response.body)).not.toMatch(
    /approval|recordedBy|createdAt|fixture-review/,
  );
});
it('does not resurrect an older notice after withdrawal, and permits reviewed republication', async () => {
  await revision('en', 1);
  await revision('en', 2, 'withdrawn');
  await request(app.getHttpServer()).get(path).expect(404);
  const id = await revision('en', 3);
  const response = await request(app.getHttpServer()).get(path).expect(200);
  expect(response.body.id).toBe(id);
});
it('keeps all five translations separate with no implicit fallback', async () => {
  for (const locale of ['en', 'pcm', 'yo', 'ha', 'ig']) {
    const id = await revision(locale, 1);
    const response = await request(app.getHttpServer())
      .get(path)
      .query({ locale })
      .expect(200);
    expect(response.body.id).toBe(id);
    expect(response.body.details.locale).toBe(locale);
  }
  await revision('en', 2, 'withdrawn');
  await request(app.getHttpServer()).get(path).expect(404);
  await request(app.getHttpServer())
    .get(path + '?locale=ha')
    .expect(200);
});
it('does not expose even a draft-only or future-only translation', async () => {
  await revision('en', 1, 'draft');
  await revision('en', 2, 'published', true);
  await request(app.getHttpServer()).get(path).expect(404);
});
it('grants the runtime only the public projection, denying history and publication writes', async () => {
  await revision('en', 1);
  for (const sql of [
    'SELECT * FROM ochuko.privacy_notice_revisions',
    'TRUNCATE ochuko.privacy_notice_revisions',
    "INSERT INTO ochuko.privacy_notice_revisions (locale,version,status,title,body) VALUES ('en',2,'draft','tampered','tampered')",
  ])
    await expect(runtime.query(sql)).rejects.toMatchObject({ code: '42501' });
  await expect(
    runtime.query(
      "UPDATE ochuko.published_privacy_notices SET title='tampered'",
    ),
  ).rejects.toBeDefined();
  await expect(
    runtime.query(
      'SELECT approval_reference FROM ochuko.published_privacy_notices',
    ),
  ).rejects.toBeDefined();
});
it('retains immutable version identities and requires approval before publication', async () => {
  const id = await revision('en', 1);
  await expect(
    owner.query(
      'UPDATE ochuko.privacy_notice_revisions SET title=$1 WHERE id=$2',
      ['changed', id],
    ),
  ).rejects.toThrow('append-only');
  await expect(
    owner.query('DELETE FROM ochuko.privacy_notice_revisions WHERE id=$1', [
      id,
    ]),
  ).rejects.toThrow('append-only');
  await expect(revision('en', 1)).rejects.toMatchObject({ code: '23505' });
  await expect(
    owner.query(`INSERT INTO ochuko.privacy_notice_revisions (locale,version,status,title,body,published_at,approval_reference)
    VALUES ('en',2,'published','TEST ONLY','TEST ONLY',now(),' ')`),
  ).rejects.toMatchObject({ code: '23514' });
  const result = await owner.query(
    'SELECT id,recorded_by,created_at FROM ochuko.privacy_notice_revisions',
  );
  expect(result.rows).toHaveLength(1);
  expect(result.rows[0].id).toBe(id);
  expect(result.rows[0].recorded_by).toBe('ochuko_migrator');
  expect(result.rows[0].created_at).toBeInstanceOf(Date);
});
