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
  listProducts,
  mapListedProduct,
  mapProductPage,
  productListQuery,
} from '../src/modules/products/product-list';

const spec = parse(
  readFileSync(resolve('../../contracts/dist/openapi.yaml'), 'utf8'),
);
const operation = spec.paths['/v1/products'].get;
const ajv = new Ajv2020({ validateFormats: false, strict: false });
ajv.addSchema(spec, 'https://products.invalid/contract');
const validProduct = ajv.getSchema(
  'https://products.invalid/contract#/components/schemas/Product',
)!;
const validPage = ajv.getSchema(
  'https://products.invalid/contract' +
    operation.responses['200'].content['application/json'].schema.$ref,
)!;
const row = {
  id: randomUUID(),
  ownerOrganizationId: randomUUID(),
  manufacturerOrganizationId: randomUUID(),
  categoryId: randomUUID(),
  name: 'TEST PRODUCT',
  brand: 'TEST BRAND',
  gtin: '00001234567890',
  countryOfOrigin: 'NG',
  status: 'under_review' as const,
  currentVersion: 2,
  evidenceLevel: 1,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-02T00:00:00Z'),
};
const encode = (v: unknown) =>
  Buffer.from(JSON.stringify(v)).toString('base64url');
it('preserves bearer protection in OpenAPI and the exact documented query surface', () => {
  expect(operation.security).toEqual([{ bearerAuth: [] }]);
  expect(operation.parameters.map((p: { name: string }) => p.name)).toEqual([
    'cursor',
    'limit',
    'status',
    'gtin',
  ]);
  expect(
    operation.parameters.find((p: { name: string }) => p.name === 'limit')
      .schema.maximum,
  ).toBe(200);
});
it('maps the actual Product schema and excludes non-contract version/private metadata', () => {
  const mapped = mapListedProduct({
    ...row,
    description: 'private-description',
    declaredClaims: { private: true },
  } as typeof row);
  expect(validProduct(mapped)).toBe(true);
  expect(mapped).toEqual({
    id: row.id,
    organizationId: row.ownerOrganizationId,
    name: row.name,
    brand: row.brand,
    gtin: row.gtin,
    categoryId: row.categoryId,
    manufacturerOrganizationId: row.manufacturerOrganizationId,
    countryOfOrigin: 'NG',
    status: 'under_review',
    currentVersion: 2,
    evidenceLevel: 1,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
  expect(JSON.stringify(mapped)).not.toContain('private');
});
it('omits nullable optional strings instead of sending contract-invalid nulls', () => {
  const mapped = mapListedProduct({ ...row, brand: null, gtin: null });
  expect(validProduct(mapped)).toBe(true);
  expect(mapped).not.toHaveProperty('brand');
  expect(mapped).not.toHaveProperty('gtin');
});
it('fails explicitly when a master record has no current version name', () => {
  expect(() => mapListedProduct({ ...row, name: null })).toThrow(
    'Current product version is unavailable',
  );
});
it('maps an empty PageProducts with no invented total or continuation', () => {
  const page = mapProductPage([], 20);
  expect(validPage(page)).toBe(true);
  expect(page).toEqual({ items: [], page: { limit: 20, hasMore: false } });
});
it('hides the lookahead and generates a reusable resource-bound opaque continuation', () => {
  const page = mapProductPage([row, { ...row, id: randomUUID() }], 1);
  expect(validPage(page)).toBe(true);
  expect(page.items).toHaveLength(1);
  expect(page.page.hasMore).toBe(true);
  expect(
    productListQuery.parse({ cursor: page.page.nextCursor, limit: '200' }),
  ).toMatchObject({ cursor: row.id, limit: 200 });
  expect(mapProductPage([row], 1).page).toEqual({ limit: 1, hasMore: false });
});
it.each(['1', '20', '200', '001'])(
  'accepts valid integer limit %s',
  (limit) => {
    expect(productListQuery.parse({ limit }).limit).toBe(Number(limit));
  },
);
it('defaults to 20 and keeps free-form status/GTIN filters exact as specified', () => {
  expect(productListQuery.parse({})).toEqual({ limit: 20 });
  expect(
    productListQuery.parse({ status: 'unknown-status', gtin: '0000123' }),
  ).toEqual({ limit: 20, status: 'unknown-status', gtin: '0000123' });
  expect(productListQuery.parse({ status: '', gtin: '' })).toEqual({
    limit: 20,
    status: '',
    gtin: '',
  });
});
it.each([
  { limit: '0' },
  { limit: '201' },
  { limit: '1.5' },
  { limit: '1e2' },
  { limit: ['1', '2'] },
  { limit: '' },
  { organizationId: randomUUID() },
  { status: ['draft', 'approved'] },
  { gtin: { not: 'a string' } },
  { cursor: '' },
  { cursor: '%' },
  { cursor: 'x'.repeat(257) },
  { cursor: encode({ v: 2, resource: 'products', after: row.id }) },
  { cursor: encode({ v: 1, resource: 'safety-alerts', after: row.id }) },
  { cursor: encode({ v: 1, resource: 'products', after: 'SQL injection' }) },
  {
    cursor: encode({ v: 1, resource: 'products', after: row.id, admin: true }),
  },
  { cursor: encode(null) },
  { cursor: encode({ v: 1, resource: 'products', after: row.id }) + '=' },
])('rejects invalid query before constructing SQL: %j', async (query) => {
  const select = jest.fn();
  await expect(
    listProducts({ select } as unknown as DatabaseSession, query),
  ).rejects.toBeDefined();
  expect(select).not.toHaveBeenCalled();
});
it('keeps the HTTP route unmounted while authentication integration is pending', async () => {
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
      .get('/v1/products')
      .expect(404);
    expect(response.body.code).toBe('not_found');
    expect(read).not.toHaveBeenCalled();
  } finally {
    await app.close();
  }
});
