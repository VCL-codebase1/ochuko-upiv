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
const operation = spec.paths['/v1/public/privacy-notice'].get;
const ajv = new Ajv2020({ validateFormats: false, strict: false });
ajv.addSchema(spec, 'https://privacy.invalid/contract');
const path = '/v1/public/privacy-notice';
let app: NestExpressApplication;
const read = jest.fn();
const published = {
  id: randomUUID(),
  locale: 'en',
  version: 2,
  title: 'TEST FIXTURE ONLY',
  body: 'Synthetic privacy copy, not approved for publication.',
  publishedAt: new Date('2026-01-01T00:00:00Z'),
};

function validate(response: request.Response, status: number) {
  const media =
    status === 200 ? 'application/json' : 'application/problem+json';
  const ref = operation.responses[String(status)].content[media].schema.$ref;
  expect(response.status).toBe(status);
  expect(response.headers['content-type']).toContain(media);
  expect(
    ajv.getSchema('https://privacy.invalid/contract' + ref)?.(response.body),
  ).toBe(true);
  expect(response.headers['cache-control']).toBe('no-store');
  expect(response.headers['x-correlation-id']).toBeTruthy();
}

beforeEach(async () => {
  read.mockReset().mockResolvedValue([published]);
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

it('is public and returns the contract GenericRecord without private publication metadata', async () => {
  expect(operation.security).toEqual([]);
  read.mockResolvedValue([
    {
      ...published,
      approvalReference: 'private-review',
      recordedBy: 'private-publisher',
      createdAt: new Date(),
    },
  ]);
  const response = await request(app.getHttpServer()).get(path);
  validate(response, 200);
  expect(response.body).toEqual({
    id: published.id,
    type: 'privacy_notice',
    status: 'published',
    reference: 'consumer_privacy_notice',
    updatedAt: published.publishedAt.toISOString(),
    details: {
      locale: 'en',
      version: 2,
      title: published.title,
      body: published.body,
    },
  });
  expect(JSON.stringify(response.body)).not.toContain('private-');
});

it('returns a documented 404 when no approved current translation exists', async () => {
  read.mockResolvedValue([]);
  const response = await request(app.getHttpServer()).get(path);
  validate(response, 404);
  expect(response.body.code).toBe('not_found');
  expect(response.body.details).toBeUndefined();
});

it.each(['en', 'pcm', 'yo', 'ha', 'ig'])(
  'accepts documented locale %s',
  async (locale) => {
    read.mockResolvedValue([{ ...published, locale }]);
    const response = await request(app.getHttpServer())
      .get(path)
      .query({ locale });
    validate(response, 200);
    expect(response.body.details.locale).toBe(locale);
  },
);

it.each([
  '?locale=fr',
  '?locale=',
  '?locale=en&locale=ha',
  '?unexpected=value',
  '?locale[$ne]=en',
])('rejects malformed query %s before database access', async (query) => {
  validate(await request(app.getHttpServer()).get(path + query), 400);
  expect(read).not.toHaveBeenCalled();
});

it('redacts internal failures into the documented 500 Problem', async () => {
  read.mockRejectedValue(new Error('private database connection password'));
  const response = await request(app.getHttpServer()).get(path);
  validate(response, 500);
  expect(JSON.stringify(response.body)).not.toMatch(
    /private|password|postgres|stack/,
  );
});

it('rate limits public reads with a documented 429 and Retry-After', async () => {
  for (let i = 0; i < 30; i++)
    await request(app.getHttpServer()).get(path).expect(200);
  const response = await request(app.getHttpServer()).get(path);
  validate(response, 429);
  expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
  expect(read).toHaveBeenCalledTimes(30);
});
