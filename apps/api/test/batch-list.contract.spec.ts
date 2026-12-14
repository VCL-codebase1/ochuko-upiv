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
import {
  batchListQuery,
  listBatches,
  mapListedBatch,
  mapBatchPage,
} from '../src/modules/batches/batch-list';

const spec = parse(
  readFileSync(resolve('../../contracts/dist/openapi.yaml'), 'utf8'),
);
const operation = spec.paths['/v1/batches'].get;
const ajv = new Ajv2020({ validateFormats: false, strict: false });
ajv.addSchema(spec, 'https://batches.invalid/contract');
const validateBatch = ajv.getSchema(
  'https://batches.invalid/contract#/components/schemas/Batch',
)!;
const validatePage = ajv.getSchema(
  'https://batches.invalid/contract' +
    operation.responses['200'].content['application/json'].schema.$ref,
)!;
const row = {
  id: randomUUID(),
  productId: randomUUID(),
  batchNumber: 'BATCH TEST',
  status: 'draft' as const,
  manufactureDate: '2024-02-29',
  expiryDate: '2026-12-31',
  facilityId: randomUUID(),
  plannedQuantity: 12n,
};
const encode = (v: unknown) =>
  Buffer.from(JSON.stringify(v)).toString('base64url');
it('preserves bearer protection and the exact documented filter/pagination surface', () => {
  expect(operation.security).toEqual([{ bearerAuth: [] }]);
  expect(operation.parameters.map((p: { name: string }) => p.name)).toEqual([
    'productId',
    'status',
    'cursor',
    'limit',
  ]);
  expect(
    operation.parameters.find((p: { name: string }) => p.name === 'limit')
      .schema.maximum,
  ).toBe(200);
});
it('maps only Batch fields, preserving calendar dates and exact quantity', () => {
  const mapped = mapListedBatch({
    ...row,
    qualityReleasedBy: 'private-actor',
    ownerOrganizationId: 'private-owner',
  } as typeof row);
  expect(validateBatch(mapped)).toBe(true);
  expect(mapped).toEqual({ ...row, plannedQuantity: 12 });
  expect(JSON.stringify(mapped)).not.toContain('private');
  expect(mapped).not.toHaveProperty('serializedQuantity');
});
it('omits null optional dates/facility and never invents serialization totals', () => {
  const mapped = mapListedBatch({
    ...row,
    manufactureDate: null,
    expiryDate: null,
    facilityId: null,
  });
  expect(validateBatch(mapped)).toBe(true);
  for (const field of [
    'manufactureDate',
    'expiryDate',
    'facilityId',
    'serializedQuantity',
  ])
    expect(mapped).not.toHaveProperty(field);
});
it('represents the largest safe integer exactly and fails on unsafe or negative values', () => {
  const mapped = mapListedBatch({
    ...row,
    plannedQuantity: BigInt(Number.MAX_SAFE_INTEGER),
  });
  expect(mapped.plannedQuantity).toBe(Number.MAX_SAFE_INTEGER);
  expect(JSON.parse(JSON.stringify(mapped)).plannedQuantity).toBe(
    Number.MAX_SAFE_INTEGER,
  );
  for (const quantity of [BigInt(Number.MAX_SAFE_INTEGER) + 1n, -1n])
    expect(() => mapListedBatch({ ...row, plannedQuantity: quantity })).toThrow(
      'cannot be represented exactly',
    );
});
it('uses bounded lookahead and a resource-specific continuation', () => {
  const page = mapBatchPage([row, { ...row, id: randomUUID() }], 1);
  expect(validatePage(page)).toBe(true);
  expect(page.items).toHaveLength(1);
  expect(page.page.hasMore).toBe(true);
  expect(
    batchListQuery.parse({ cursor: page.page.nextCursor, limit: '200' }),
  ).toMatchObject({ cursor: row.id, limit: 200 });
  expect(mapBatchPage([row], 1).page).toEqual({ limit: 1, hasMore: false });
  expect(mapBatchPage([], 20)).toEqual({
    items: [],
    page: { limit: 20, hasMore: false },
  });
});
it.each(['1', '20', '200', '001'])('accepts integer limit %s', (limit) => {
  expect(batchListQuery.parse({ limit }).limit).toBe(Number(limit));
});
it('defaults to 20 and treats status as the free-form exact filter specified by OpenAPI', () => {
  expect(batchListQuery.parse({})).toEqual({ limit: 20 });
  expect(
    batchListQuery.parse({ status: 'unknown', productId: row.productId }),
  ).toMatchObject({ status: 'unknown', productId: row.productId });
});
it.each([
  { productId: 'invalid' },
  { productId: [row.productId] },
  { status: ['draft'] },
  { limit: '0' },
  { limit: '201' },
  { limit: '1.5' },
  { limit: '1e2' },
  { limit: ['1', '2'] },
  { limit: '' },
  { organizationId: randomUUID() },
  { cursor: '' },
  { cursor: '%' },
  { cursor: 'x'.repeat(257) },
  { cursor: encode({ v: 2, resource: 'batches', after: row.id }) },
  { cursor: encode({ v: 1, resource: 'products', after: row.id }) },
  { cursor: encode({ v: 1, resource: 'batches', after: 'SQL injection' }) },
  { cursor: encode({ v: 1, resource: 'batches', after: row.id, admin: true }) },
  { cursor: encode(null) },
  { cursor: encode({ v: 1, resource: 'batches', after: row.id }) + '=' },
])('rejects malformed query before SQL: %j', async (query) => {
  const select = jest.fn();
  await expect(
    listBatches({ select } as unknown as DatabaseSession, query),
  ).rejects.toBeDefined();
  expect(select).not.toHaveBeenCalled();
});
it('keeps batch-list HTTP unmounted pending authentication integration', async () => {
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
    const result = await request(app.getHttpServer())
      .get('/v1/batches')
      .set('Authorization', 'Bearer untrusted-fixture-token')
      .expect(404);
    expect(result.body.code).toBe('not_found');
    expect(read).not.toHaveBeenCalled();
  } finally {
    await app.close();
  }
});
