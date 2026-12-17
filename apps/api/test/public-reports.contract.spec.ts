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
const operation = spec.paths['/v1/public/reports'].post;
const ajv = new Ajv2020({ validateFormats: false, strict: false });
ajv.addSchema(spec, 'https://reports.invalid/contract');
const path = '/v1/public/reports';
const key = 'public-report-idempotency-key-1';
const body = { description: 'Suspicious product observed at a market stall.' };
let app: NestExpressApplication;
const run = jest.fn();

function validate(response: request.Response, status: number) {
  const media =
    status === 202 ? 'application/json' : 'application/problem+json';
  const ref = operation.responses[String(status)].content[media].schema.$ref;
  expect(response.status).toBe(status);
  expect(response.headers['content-type']).toContain(media);
  expect(
    ajv.getSchema('https://reports.invalid/contract' + ref)?.(response.body),
  ).toBe(true);
  expect(response.headers['cache-control']).toBe('no-store');
  expect(response.headers['x-correlation-id']).toBeTruthy();
}

beforeEach(async () => {
  run.mockReset().mockImplementation(async (work) =>
    work({
      query: async () => ({
        rows: [
          {
            submit_public_report: {
              reportId: randomUUID(),
              caseReference: 'CASE-FIXTURE',
              status: 'submitted',
              receivedAt: new Date('2026-01-01T00:00:00Z').toISOString(),
              message: 'Report received for review',
            },
          },
        ],
      }),
    }),
  );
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

it('is public and returns a contract-valid acknowledgement', async () => {
  expect(operation.security).toEqual([]);
  const response = await request(app.getHttpServer())
    .post(path)
    .set('Idempotency-Key', key)
    .send(body);
  validate(response, 202);
  expect(response.body.status).toBe('submitted');
  expect(run).toHaveBeenCalledTimes(1);
});

it('rejects a missing or malformed idempotency key before touching the database', async () => {
  const missing = await request(app.getHttpServer()).post(path).send(body);
  validate(missing, 400);
  const short = await request(app.getHttpServer())
    .post(path)
    .set('Idempotency-Key', 'short')
    .send(body);
  validate(short, 400);
  expect(run).not.toHaveBeenCalled();
});

it('rejects invalid report fields and location without explicit permission', async () => {
  const empty = await request(app.getHttpServer())
    .post(path)
    .set('Idempotency-Key', key)
    .send({});
  validate(empty, 400);
  const location = await request(app.getHttpServer())
    .post(path)
    .set('Idempotency-Key', key)
    .send({ ...body, latitude: 9.1, longitude: 7.4 });
  validate(location, 400);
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

it('fails closed as 500 for a malformed database result', async () => {
  run.mockImplementationOnce(async (work) =>
    work({ query: async () => ({ rows: [{ submit_public_report: {} }] }) }),
  );
  const response = await request(app.getHttpServer())
    .post(path)
    .set('Idempotency-Key', key)
    .send(body);
  validate(response, 500);
});
