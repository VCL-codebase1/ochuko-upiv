import { generateKeyPairSync } from 'node:crypto';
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
import { issueAccessToken } from '../src/modules/identity/credentials';
import { IdentitySessions } from '../src/modules/identity/sessions';
import { setUpHttp } from '../src/setup';

const spec = parse(
  readFileSync(resolve('../../contracts/dist/openapi.yaml'), 'utf8'),
);
const operation = spec.paths['/v1/auth/context'].get;
const ajv = new Ajv2020({ validateFormats: false, strict: false });
ajv.addSchema(spec, 'https://auth.invalid/contract');
const { privateKey, publicKey } = generateKeyPairSync('ed25519');

let app: NestExpressApplication;
const isActive = jest.fn();
const transaction = jest.fn();

function validate(response: request.Response, status: number) {
  const media =
    status === 200 ? 'application/json' : 'application/problem+json';
  const ref = operation.responses[String(status)].content[media].schema.$ref;
  expect(response.status).toBe(status);
  expect(response.headers['content-type']).toContain(media);
  expect(
    ajv.getSchema('https://auth.invalid/contract' + ref)?.(response.body),
  ).toBe(true);
  expect(response.headers['cache-control']).toBe('no-store');
  expect(response.headers['x-correlation-id']).toBeTruthy();
}

async function bearer() {
  return `Bearer ${await issueAccessToken(
    {
      principalId: '11111111-1111-4111-8111-111111111111',
      sessionId: '22222222-2222-4222-8222-222222222222',
    },
    privateKey,
    'https://issuer.test',
    'ochuko-api',
  )}`;
}

beforeEach(async () => {
  isActive.mockReset().mockResolvedValue(true);
  transaction.mockReset().mockImplementation((work) =>
    work({
      query: jest.fn().mockResolvedValue({
        rows: [
          {
            context: {
              subjectId: '11111111-1111-4111-8111-111111111111',
              displayName: 'Test User',
              mfaRequired: false,
              memberships: [
                {
                  organizationId: '33333333-3333-4333-8333-333333333333',
                  organizationName: 'Acme',
                  roles: ['owner'],
                  facilityIds: [],
                },
              ],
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
        AUTH_ISSUER: 'https://issuer.test',
        AUTH_AUDIENCE: 'ochuko-api',
        AUTH_ACCESS_PUBLIC_KEY_PEM: publicKey
          .export({ format: 'pem', type: 'spki' })
          .toString(),
      }),
    )
    .overrideProvider(Database)
    .useValue({ transaction, assertReady: jest.fn() })
    .overrideProvider(IdentitySessions)
    .useValue({ isActive })
    .compile();
  app = module.createNestApplication<NestExpressApplication>({ logger: false });
  setUpHttp(app);
  await app.init();
});

afterEach(async () => {
  await app.close();
});

it('returns contract-valid auth context for an active session', async () => {
  const response = await request(app.getHttpServer())
    .get('/v1/auth/context')
    .set('Authorization', await bearer());
  validate(response, 200);
  expect(response.body.subjectId).toBe('11111111-1111-4111-8111-111111111111');
  expect(response.body.memberships[0].organizationName).toBe('Acme');
});

it('rejects missing bearer token', async () => {
  const response = await request(app.getHttpServer()).get('/v1/auth/context');
  validate(response, 401);
});

it('rejects inactive session', async () => {
  isActive.mockResolvedValue(false);
  const response = await request(app.getHttpServer())
    .get('/v1/auth/context')
    .set('Authorization', await bearer());
  validate(response, 401);
});
