import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { parse } from 'yaml';
import Ajv2020 from 'ajv/dist/2020';
import { AppModule } from '../src/app.module';
import { CONFIG, readConfig } from '../src/config/config';
import {
  Database,
  type DatabaseSession,
} from '../src/database/database.module';
import { setUpHttp } from '../src/setup';
import {
  getOrganization,
  mapOrganizationProfile,
} from '../src/modules/organizations/organization-profile';

const spec = parse(
  readFileSync(resolve('../../contracts/dist/openapi.yaml'), 'utf8'),
);
const operation = spec.paths['/v1/organizations/{organizationId}'].get;
const ajv = new Ajv2020({ validateFormats: false, strict: false });
ajv.addSchema(spec, 'https://org.invalid/contract');
const validate = ajv.getSchema(
  'https://org.invalid/contract' +
    operation.responses['200'].content['application/json'].schema.$ref,
)!;
const row = {
  id: randomUUID(),
  legalName: 'ORGANIZATION PROFILE TEST',
  displayName: 'DISPLAY TEST',
  organizationType: 'manufacturer' as const,
  onboardingStatus: 'under_review' as const,
  registrationNumber: '0000123',
  countryCode: 'NG',
  evidenceLevel: 1,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-02T00:00:00Z'),
};
it('preserves bearer protection and the documented organizationId path', () => {
  expect(operation.security).toEqual([{ bearerAuth: [] }]);
  expect(operation.parameters.map((p: { name: string }) => p.name)).toEqual([
    'organizationId',
  ]);
});
it('maps the Organization schema without contact, address or approval metadata', () => {
  const mapped = mapOrganizationProfile({
    ...row,
    email: 'private@example.invalid',
    phone: 'private-phone',
    address: { private: true },
    approvedAt: new Date(),
  } as typeof row);
  expect(validate(mapped)).toBe(true);
  expect(mapped).toEqual({
    id: row.id,
    legalName: row.legalName,
    displayName: row.displayName,
    type: 'manufacturer',
    status: 'under_review',
    registrationNumber: '0000123',
    countryCode: 'NG',
    evidenceLevel: 1,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
  expect(JSON.stringify(mapped)).not.toMatch(
    /private|email|phone|address|approvedAt/,
  );
});
it('omits null optional values and preserves empty strings when supplied', () => {
  const mapped = mapOrganizationProfile({
    ...row,
    displayName: null,
    registrationNumber: null,
  });
  expect(validate(mapped)).toBe(true);
  expect(mapped).not.toHaveProperty('displayName');
  expect(mapped).not.toHaveProperty('registrationNumber');
  expect(
    mapOrganizationProfile({ ...row, displayName: '', registrationNumber: '' }),
  ).toMatchObject({ displayName: '', registrationNumber: '' });
});
it.each([undefined, null, '', 1, {}, ['invalid'], 'not-a-uuid', "' OR 1=1 --"])(
  'validates organization identity before SQL: %j',
  async (id) => {
    const select = jest.fn();
    await expect(
      getOrganization({ select } as unknown as DatabaseSession, id),
    ).rejects.toBeDefined();
    expect(select).not.toHaveBeenCalled();
  },
);
it('keeps organization-profile HTTP unmounted while authentication integration is pending', async () => {
  const read = jest.fn();
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(CONFIG)
    .useValue(
      readConfig({
        NODE_ENV: 'test',
        DATABASE_URL: 'postgres://unused@localhost/unused',
      }),
    )
    .overrideProvider(Database)
    .useValue({ drizzleTransaction: read, tenantTransaction: read })
    .compile();
  const app = module.createNestApplication<NestExpressApplication>({
    logger: false,
  });
  setUpHttp(app);
  await app.init();
  try {
    const response = await request(app.getHttpServer())
      .get('/v1/organizations/' + randomUUID())
      .set('Authorization', 'Bearer untrusted-fixture-token')
      .expect(404);
    expect(response.body.code).toBe('not_found');
    expect(read).not.toHaveBeenCalled();
  } finally {
    await app.close();
  }
});
