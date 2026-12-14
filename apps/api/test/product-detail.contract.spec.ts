import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { parse } from 'yaml';
import Ajv2020 from 'ajv/dist/2020';
import { AppModule } from '../src/app.module';
import { CONFIG, readConfig } from '../src/config/config';
import {
  Database,
  type DatabaseSession,
} from '../src/database/database.module';
import { setUpHttp } from '../src/setup';
import { getProduct } from '../src/modules/products/product-detail';
import { mapListedProduct } from '../src/modules/products/product-list';

const spec = parse(
  readFileSync(resolve('../../contracts/dist/openapi.yaml'), 'utf8'),
);
const operation = spec.paths['/v1/products/{productId}'].get;
const ajv = new Ajv2020({ validateFormats: false, strict: false });
ajv.addSchema(spec, 'https://product-detail.invalid/contract');
const validate = ajv.getSchema(
  'https://product-detail.invalid/contract' +
    operation.responses['200'].content['application/json'].schema.$ref,
)!;
it('preserves the documented Product response and bearer requirement', () => {
  expect(operation.security).toEqual([{ bearerAuth: [] }]);
  expect(operation.parameters.map((p: { name: string }) => p.name)).toEqual([
    'productId',
  ]);
  const mapped = mapListedProduct({
    id: randomUUID(),
    ownerOrganizationId: randomUUID(),
    categoryId: randomUUID(),
    manufacturerOrganizationId: randomUUID(),
    name: 'APPROVED DETAIL TEST',
    brand: null,
    gtin: null,
    countryOfOrigin: 'NG',
    status: 'approved',
    currentVersion: 2,
    evidenceLevel: 1,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-02T00:00:00Z'),
  });
  expect(validate(mapped)).toBe(true);
  expect(mapped).not.toHaveProperty('brand');
  expect(mapped).not.toHaveProperty('gtin');
});
it.each([undefined, null, '', 123, {}, ['a'], 'not-a-uuid', "' OR 1=1 --"])(
  'rejects malformed product identity before SQL: %j',
  async (id) => {
    const select = jest.fn();
    await expect(
      getProduct({ select } as unknown as DatabaseSession, id),
    ).rejects.toBeDefined();
    expect(select).not.toHaveBeenCalled();
  },
);
it('keeps product-detail HTTP unmounted pending authentication integration', async () => {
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
      .get('/v1/products/' + randomUUID())
      .set('Authorization', 'Bearer untrusted-fixture-token')
      .expect(404);
    expect(response.body.code).toBe('not_found');
    expect(read).not.toHaveBeenCalled();
  } finally {
    await app.close();
  }
});
