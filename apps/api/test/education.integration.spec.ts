import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import request from 'supertest';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from '../src/app.module';
import { CONFIG, readConfig } from '../src/config/config';
import { setUpHttp } from '../src/setup';

let owner: Client;
let runtime: Client;
let app: NestExpressApplication;
const ids: string[] = [];
function url(name: string) {
  const value = process.env[name];
  if (!value || new URL(value).pathname !== '/ochuko_test')
    throw new Error('Education fixtures require isolated ochuko_test');
  return value;
}
async function revision(
  topic: string,
  locale: string,
  version: number,
  status = 'published',
  future = false,
) {
  const id = randomUUID();
  ids.push(id);
  await owner.query(
    `INSERT INTO ochuko.consumer_education_revisions
    (id,topic,locale,version,status,title,body,published_at,approval_reference)
    VALUES ($1,$2,$3,$4,$5,'TEST FIXTURE ONLY','Synthetic content - not approved for production',
    now() + $6::interval,'fixture-review')`,
    [id, topic, locale, version, status, future ? '1 day' : '-1 day'],
  );
  return id;
}
beforeAll(async () => {
  owner = new Client({ connectionString: url('TEST_DATABASE_URL') });
  runtime = new Client({ connectionString: url('TEST_RUNTIME_DATABASE_URL') });
  await owner.connect();
  await runtime.connect();
  await owner.query('TRUNCATE ochuko.consumer_education_revisions');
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
afterAll(async () => {
  await app?.close();
  if (owner) {
    await owner.query('TRUNCATE ochuko.consumer_education_revisions');
    await owner.end();
  }
  await runtime?.end();
});

it('starts empty without production seed content', async () => {
  const response = await request(app.getHttpServer()).get(
    '/v1/public/education',
  );
  expect(response.status).toBe(200);
  expect(response.body.items).toEqual([]);
});
it('returns only the newest effective publication, with no draft, scheduled or withdrawn leaks', async () => {
  await revision('scan', 'en', 1);
  const current = await revision('scan', 'en', 2);
  await revision('scan', 'en', 3, 'draft');
  await revision('scan', 'en', 4, 'published', true);
  await revision('report', 'en', 1);
  await revision('report', 'en', 2, 'withdrawn');
  await revision('limitations', 'en', 1, 'draft');
  const response = await request(app.getHttpServer()).get(
    '/v1/public/education',
  );
  expect(response.status).toBe(200);
  expect(response.body.items.map((x: { id: string }) => x.id)).toEqual([
    current,
  ]);
  expect(response.body.items[0].details.locale).toBe('en');
  expect(response.body.page).toEqual({ limit: 4, hasMore: false, total: 1 });
});
it('isolates all five locales and does not fall back to another language', async () => {
  for (const locale of ['pcm', 'yo', 'ha', 'ig']) {
    const id = await revision('scan', locale, 1);
    const response = await request(app.getHttpServer())
      .get('/v1/public/education')
      .query({ locale });
    expect(response.status).toBe(200);
    expect(response.body.items.map((x: { id: string }) => x.id)).toEqual([id]);
    expect(response.body.items[0].details.locale).toBe(locale);
  }
  await revision('scan', 'ig', 2, 'withdrawn');
  const response = await request(app.getHttpServer()).get(
    '/v1/public/education?locale=ig',
  );
  expect(response.body.items).toEqual([]);
});
it('denies the application role raw revision access and publication writes', async () => {
  await expect(
    runtime.query('SELECT * FROM ochuko.consumer_education_revisions'),
  ).rejects.toMatchObject({ code: '42501' });
  await expect(
    runtime.query(
      "UPDATE ochuko.published_consumer_education SET title='tampered'",
    ),
  ).rejects.toBeDefined();
  await expect(
    runtime.query('TRUNCATE ochuko.consumer_education_revisions'),
  ).rejects.toMatchObject({ code: '42501' });
  await expect(
    runtime.query(
      'SELECT approval_reference FROM ochuko.published_consumer_education',
    ),
  ).rejects.toBeDefined();
});
it('preserves immutable revision history, including withdrawn decisions', async () => {
  await expect(
    owner.query(
      'UPDATE ochuko.consumer_education_revisions SET title=$1 WHERE id=$2',
      ['changed', ids[0]],
    ),
  ).rejects.toThrow('append-only');
  await expect(
    owner.query('DELETE FROM ochuko.consumer_education_revisions WHERE id=$1', [
      ids[0],
    ]),
  ).rejects.toThrow('append-only');
  const result = await owner.query(
    'SELECT count(*)::int AS count FROM ochuko.consumer_education_revisions',
  );
  expect(result.rows[0].count).toBe(ids.length);
});
