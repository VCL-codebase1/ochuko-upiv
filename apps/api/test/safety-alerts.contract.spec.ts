import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import Ajv2020 from 'ajv/dist/2020';
import request from 'supertest';
import { parse } from 'yaml';
import { AppModule } from '../src/app.module';
import { CONFIG, readConfig } from '../src/config/config';
import { Database } from '../src/database/database.module';
import { setUpHttp } from '../src/setup';

const spec = parse(
  readFileSync(resolve('../../contracts/dist/openapi.yaml'), 'utf8'),
);
const operation = spec.paths['/v1/public/safety-alerts'].get;
const ajv = new Ajv2020({ validateFormats: false, strict: false });
ajv.addSchema(spec, 'https://safety.invalid/contract');
const path = '/v1/public/safety-alerts';
const encode = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');
let app: NestExpressApplication;
const read = jest.fn();
const published = {
  id: randomUUID(),
  authorityId: randomUUID(),
  title: 'TEST FIXTURE ONLY',
  message: 'Synthetic warning, not an official safety alert.',
  severity: 'critical',
  effectiveAt: new Date('2026-01-01T00:00:00Z'),
  expiresAt: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
};
function validate(response: request.Response, status: number) {
  const media =
    status === 200 ? 'application/json' : 'application/problem+json';
  const ref = operation.responses[String(status)].content[media].schema.$ref;
  expect(response.status).toBe(status);
  expect(response.headers['content-type']).toContain(media);
  expect(
    ajv.getSchema('https://safety.invalid/contract' + ref)?.(response.body),
  ).toBe(true);
  expect(response.headers['cache-control']).toBe('no-store');
  expect(response.headers['x-correlation-id']).toBeTruthy();
}
beforeEach(async () => {
  read.mockReset().mockResolvedValue([]);
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(CONFIG)
    .useValue(
      readConfig({
        NODE_ENV: 'test',
        DATABASE_URL: 'postgres://unused@localhost/unused',
      }),
    )
    .overrideProvider(Database)
    .useValue({ drizzleTransaction: read })
    .compile();
  app = module.createNestApplication<NestExpressApplication>({ logger: false });
  setUpHttp(app);
  await app.init();
});
afterEach(async () => {
  await app.close();
});

it('is public and returns a contract-valid empty default page', async () => {
  expect(operation.security).toEqual([]);
  const response = await request(app.getHttpServer()).get(path);
  validate(response, 200);
  expect(response.body).toEqual({
    items: [],
    page: { limit: 20, hasMore: false },
  });
});
it('maps only the public warning fields and never exposes evidence or internal scope identifiers', async () => {
  read.mockResolvedValue([
    {
      ...published,
      evidenceDocumentIds: ['private-evidence'],
      scope: 'private-stock',
      authorityAccountStatus: 'private-status',
    },
  ]);
  const response = await request(app.getHttpServer()).get(path);
  validate(response, 200);
  expect(response.body.items).toEqual([
    {
      id: published.id,
      type: 'safety_alert',
      status: 'published',
      createdAt: published.createdAt.toISOString(),
      details: {
        authorityId: published.authorityId,
        title: published.title,
        message: published.message,
        severity: 'critical',
        effectiveAt: published.effectiveAt.toISOString(),
        expiresAt: null,
      },
    },
  ]);
  expect(JSON.stringify(response.body)).not.toContain('private-');
});
it('uses a lookahead row to emit a usable opaque next cursor without exposing that extra item', async () => {
  read.mockResolvedValue([published, { ...published, id: randomUUID() }]);
  const first = await request(app.getHttpServer()).get(path + '?limit=1');
  validate(first, 200);
  expect(first.body.items).toHaveLength(1);
  expect(first.body.page.hasMore).toBe(true);
  expect(typeof first.body.page.nextCursor).toBe('string');
  read.mockResolvedValue([]);
  const next = await request(app.getHttpServer())
    .get(path)
    .query({ limit: 1, cursor: first.body.page.nextCursor });
  validate(next, 200);
  expect(next.body.page).toEqual({ limit: 1, hasMore: false });
});
it('handles expiring notices and a terminal page without a continuation token', async () => {
  const expiresAt = new Date('2027-01-01T00:00:00Z');
  read.mockResolvedValue([{ ...published, expiresAt, severity: 'warning' }]);
  const response = await request(app.getHttpServer()).get(path + '?limit=1');
  validate(response, 200);
  expect(response.body.page).toEqual({ limit: 1, hasMore: false });
  expect(response.body.items[0].details.expiresAt).toBe(
    expiresAt.toISOString(),
  );
});
it.each(['1', '20', '100', '001'])(
  'accepts documented integer limit %s',
  async (limit) => {
    const response = await request(app.getHttpServer())
      .get(path)
      .query({ limit });
    validate(response, 200);
    expect(response.body.page.limit).toBe(Number(limit));
  },
);
it.each([
  '?limit=0',
  '?limit=101',
  '?limit=-1',
  '?limit=1.5',
  '?limit=1e2',
  '?limit=NaN',
  '?limit=',
  '?limit=1&limit=2',
  '?locale=en',
  '?cursor=',
  '?cursor=%%%%',
  '?cursor=en&cursor=ha',
  '?cursor[$ne]=en',
  '?cursor=' + 'x'.repeat(257),
  '?cursor=' + encode(null),
  '?cursor=' + encode({ v: 2, after: published.id }),
  '?cursor=' + encode({ v: 1, after: 'x; DROP TABLE safety_alerts' }),
  '?cursor=' + encode({ v: 1, after: published.id, admin: true }),
  '?cursor=' + encode({ v: 1, after: published.id }) + '=',
])('rejects malformed query %s before database access', async (query) => {
  validate(await request(app.getHttpServer()).get(path + query), 400);
  expect(read).not.toHaveBeenCalled();
});
it('redacts internal failures into the documented 500 Problem', async () => {
  read.mockRejectedValue(new Error('private database password'));
  const response = await request(app.getHttpServer()).get(path);
  validate(response, 500);
  expect(JSON.stringify(response.body)).not.toMatch(
    /private|password|postgres|stack/,
  );
});
it('rate limits the public collection with a documented 429 and Retry-After', async () => {
  for (let i = 0; i < 30; i++)
    await request(app.getHttpServer()).get(path).expect(200);
  const response = await request(app.getHttpServer()).get(path);
  validate(response, 429);
  expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
  expect(read).toHaveBeenCalledTimes(30);
});
