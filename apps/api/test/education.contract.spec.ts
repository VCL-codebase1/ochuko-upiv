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
const operation = spec.paths['/v1/public/education'].get;
const ajv = new Ajv2020({ validateFormats: false, strict: false });
ajv.addSchema(spec, 'https://education.invalid/contract');
let app: NestExpressApplication;
const read = jest.fn();
const published = {
  id: randomUUID(),
  topic: 'scan',
  locale: 'en',
  version: 2,
  title: 'TEST FIXTURE ONLY',
  body: 'Synthetic guidance, not approved copy.',
  publishedAt: new Date('2026-01-01T00:00:00Z'),
};

function validate(response: request.Response, status: number) {
  const media =
    status === 200 ? 'application/json' : 'application/problem+json';
  const ref = operation.responses[String(status)].content[media].schema.$ref;
  expect(response.status).toBe(status);
  expect(response.headers['content-type']).toContain(media);
  expect(
    ajv.getSchema('https://education.invalid/contract' + ref)?.(response.body),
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

it('is public and returns a contract-valid empty publication collection', async () => {
  expect(operation.security).toEqual([]);
  const response = await request(app.getHttpServer()).get(
    '/v1/public/education',
  );
  validate(response, 200);
  expect(response.body).toEqual({
    items: [],
    page: { limit: 4, hasMore: false, total: 0 },
  });
});

it('maps only public fields into the existing GenericRecord details envelope', async () => {
  read.mockResolvedValue([
    {
      ...published,
      approvalReference: 'private-review',
      recordedBy: 'private-publisher',
    },
  ]);
  const response = await request(app.getHttpServer()).get(
    '/v1/public/education?locale=en',
  );
  validate(response, 200);
  expect(response.body.items[0]).toEqual({
    id: published.id,
    type: 'consumer_education',
    status: 'published',
    reference: 'scan',
    updatedAt: published.publishedAt.toISOString(),
    details: {
      locale: 'en',
      topic: 'scan',
      version: 2,
      title: published.title,
      body: published.body,
    },
  });
  expect(JSON.stringify(response.body)).not.toContain('private-');
});

it.each(['en', 'pcm', 'yo', 'ha', 'ig'])(
  'accepts documented locale %s',
  async (locale) => {
    validate(
      await request(app.getHttpServer())
        .get('/v1/public/education')
        .query({ locale }),
      200,
    );
  },
);

it.each([
  '?locale=fr',
  '?locale=',
  '?locale=en&locale=ha',
  '?unexpected=value',
  '?locale[$ne]=en',
])('rejects malformed query %s before database access', async (query) => {
  validate(
    await request(app.getHttpServer()).get('/v1/public/education' + query),
    400,
  );
  expect(read).not.toHaveBeenCalled();
});

it('returns a generic contract-valid 500 on database failure', async () => {
  read.mockRejectedValue(new Error('private database connection password'));
  const response = await request(app.getHttpServer()).get(
    '/v1/public/education',
  );
  validate(response, 500);
  expect(JSON.stringify(response.body)).not.toContain('private');
});

it('rate limits the public collection with a contract-valid problem and Retry-After', async () => {
  for (let i = 0; i < 30; i++)
    await request(app.getHttpServer()).get('/v1/public/education').expect(200);
  const response = await request(app.getHttpServer()).get(
    '/v1/public/education',
  );
  validate(response, 429);
  expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
  expect(read).toHaveBeenCalledTimes(30);
});
