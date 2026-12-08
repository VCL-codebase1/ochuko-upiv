import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import Ajv2020 from 'ajv/dist/2020';
import request from 'supertest';
import { parse } from 'yaml';
import { AppModule } from '../src/app.module';
import { CONFIG, readConfig } from '../src/config/config';
import { setUpHttp } from '../src/setup';

const media = 'application/problem+json';
const spec = parse(
  readFileSync(resolve('../../contracts/dist/openapi.yaml'), 'utf8'),
);
const operation = spec.paths['/v1/public/verify/{code}'].get;
const documentId = 'https://contract.invalid/openapi';
const ajv = new Ajv2020({ validateFormats: false, strict: false });
ajv.addSchema(spec, documentId);
let app: NestExpressApplication;

function assertProblem(response: request.Response, status: number) {
  const schemaRef = operation.responses[String(status)].content[media].schema
    .$ref as string;
  expect(response.status).toBe(status);
  expect(response.headers['content-type']).toMatch(
    /^application\/problem\+json/,
  );
  expect(response.headers['cache-control']).toBe('no-store');
  expect(response.body.correlationId).toBe(
    response.headers['x-correlation-id'],
  );
  expect(ajv.getSchema(documentId + schemaRef)?.(response.body)).toBe(true);
  expect(response.body.status).toBe(status);
}

beforeEach(async () => {
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(CONFIG)
    .useValue(
      readConfig({
        NODE_ENV: 'test',
        DATABASE_URL: 'postgres://unused@localhost/unused',
      }),
    )
    .compile();
  app = module.createNestApplication<NestExpressApplication>({ logger: false });
  setUpHttp(app);
  await app.init();
});

afterEach(async () => {
  await app?.close();
});

it('returns a contract-valid 503 without credentials when verification prerequisites are unavailable', async () => {
  expect(operation.security).toEqual([]);
  const response = await request(app.getHttpServer()).get(
    '/v1/public/verify/fixture-code?locale=en',
  );
  assertProblem(response, 503);
  expect(response.body.code).toBe('verification_unavailable');
  expect(JSON.stringify(response.body)).not.toContain('fixture-code');
});

it('returns a contract-valid 400 when validation fails', async () => {
  const response = await request(app.getHttpServer()).get(
    '/v1/public/verify/fixture-code?locale=unexpected',
  );
  assertProblem(response, 400);
});

it('returns a contract-valid 429 with Retry-After after the in-memory rate limit', async () => {
  const server = request(app.getHttpServer());
  for (let attempt = 0; attempt < 30; attempt++) {
    const response = await server.get('/v1/public/verify/fixture-code');
    expect(response.status).toBe(503);
  }
  const response = await server.get('/v1/public/verify/fixture-code');
  assertProblem(response, 429);
  expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
});

it('leaves pending business routes unregistered', async () => {
  await request(app.getHttpServer())
    .post('/v1/organizations')
    .send({})
    .expect(404);
});

it('validates completed and unavailable examples against their documented schemas', () => {
  for (const [status, contentType, name] of [
    ['200', 'application/json', 'inactive'],
    ['503', media, 'verificationUnavailable'],
  ] as const) {
    const response = operation.responses[status].content[contentType];
    const validate = ajv.getSchema(documentId + response.schema.$ref);
    expect(validate?.(response.examples[name].value)).toBe(true);
  }
});
