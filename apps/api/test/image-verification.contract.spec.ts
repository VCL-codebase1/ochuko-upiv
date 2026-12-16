import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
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
const operation = spec.paths['/v1/public/verify/image'].post;
const ajv = new Ajv2020({ validateFormats: false, strict: false });
ajv.addSchema(spec, 'https://image-verify.invalid/contract');
const path = '/v1/public/verify/image';
const key = 'image-verification-idempotency-key';
const body = { documentId: randomUUID(), locale: 'en' };
let app: NestExpressApplication;
const run = jest.fn();

function validate(response: request.Response, status: number) {
  const ref =
    operation.responses[String(status)].content['application/problem+json']
      .schema.$ref;
  expect(response.status).toBe(status);
  expect(response.headers['content-type']).toContain(
    'application/problem+json',
  );
  expect(
    ajv.getSchema('https://image-verify.invalid/contract' + ref)?.(
      response.body,
    ),
  ).toBe(true);
  expect(response.headers['cache-control']).toBe('no-store');
  expect(response.headers['x-correlation-id']).toBeTruthy();
}

beforeEach(async () => {
  run.mockReset().mockResolvedValue(undefined);
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(CONFIG)
    .useValue(
      readConfig({
        NODE_ENV: 'test',
        DATABASE_URL: 'postgres://unused@localhost/unused',
      }),
    )
    .overrideProvider(Database)
    .useValue({ transaction: run })
    .compile();
  app = module.createNestApplication<NestExpressApplication>({ logger: false });
  setUpHttp(app);
  await app.init();
});
afterEach(async () => {
  await app.close();
});

it('is public, requires an idempotency key and stays fail-closed at 503', async () => {
  expect(operation.security).toEqual([]);
  const missing = await request(app.getHttpServer()).post(path).send(body);
  validate(missing, 400);
  const response = await request(app.getHttpServer())
    .post(path)
    .set('Idempotency-Key', key)
    .send(body);
  validate(response, 503);
  expect(run).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(response.body)).not.toMatch(/verified|product/);
});

it('rejects invalid document identifiers and locales before the database', async () => {
  const invalid = await request(app.getHttpServer())
    .post(path)
    .set('Idempotency-Key', key)
    .send({ documentId: 'not-a-uuid' });
  validate(invalid, 400);
  const locale = await request(app.getHttpServer())
    .post(path)
    .set('Idempotency-Key', key)
    .send({ ...body, locale: 'fr' });
  validate(locale, 400);
  expect(run).not.toHaveBeenCalled();
});

it('maps an idempotency conflict to 409', async () => {
  run.mockImplementationOnce(async () => {
    throw { code: '23P01' };
  });
  const response = await request(app.getHttpServer())
    .post(path)
    .set('Idempotency-Key', key)
    .send(body);
  validate(response, 409);
});

it('maps oversized payloads to 413', async () => {
  const response = await request(app.getHttpServer())
    .post(path)
    .set('Idempotency-Key', key)
    .send({ ...body, imageBase64: 'A'.repeat(200_000) });
  validate(response, 413);
  expect(run).not.toHaveBeenCalled();
});

it('fails closed as 500 for an unexpected database error', async () => {
  run.mockImplementationOnce(async () => {
    throw new Error('database unavailable');
  });
  const response = await request(app.getHttpServer())
    .post(path)
    .set('Idempotency-Key', key)
    .send(body);
  validate(response, 500);
});
