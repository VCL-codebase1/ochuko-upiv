import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Client } from 'pg';
import { sql } from 'drizzle-orm';
import { parse } from 'yaml';
import Ajv2020 from 'ajv/dist/2020';
import { Database } from '../src/database/database.module';
import { readConfig } from '../src/config/config';
import { listBatches } from '../src/modules/batches/batch-list';

const a = randomUUID(),
  b = randomUUID(),
  category = randomUUID(),
  productA = randomUUID(),
  productB = randomUUID(),
  alternate = randomUUID(),
  facility = randomUUID();
let owner: Client;
let database: Database;
let granted = false;
const spec = parse(
  readFileSync(resolve('../../contracts/openapi/openapi.yaml'), 'utf8'),
  { maxAliasCount: 10000 },
);
const ajv = new Ajv2020({ validateFormats: false, strict: false });
ajv.addSchema(spec, 'https://batch-db.invalid/contract');
const validate = ajv.getSchema(
  'https://batch-db.invalid/contract#/components/schemas/PageBatches',
)!;
function url(name: string) {
  const value = process.env[name];
  if (!value || new URL(value).pathname !== '/ochuko_test')
    throw new Error('Batch fixtures require ochuko_test');
  return value;
}
async function seed(
  org = a,
  product = productA,
  status = 'draft',
  quantity = '12',
) {
  const id = randomUUID();
  await owner.query(
    `INSERT INTO ochuko.production_batches(id,owner_organization_id,product_id,batch_number,status,planned_quantity,manufacture_date,expiry_date,facility_id)
 VALUES ($1,$2,$3,$4,$5,$6,'2024-02-29','2026-12-31',$7)`,
    [
      id,
      org,
      product,
      'BATCH-' + id,
      status,
      quantity,
      org === a ? facility : null,
    ],
  );
  return id;
}
async function clean() {
  await owner.query(
    'DELETE FROM ochuko.production_batches WHERE owner_organization_id=ANY($1::uuid[])',
    [[a, b]],
  );
}
beforeAll(async () => {
  owner = new Client({ connectionString: url('TEST_DATABASE_URL') });
  await owner.connect();
  database = new Database(
    readConfig({
      NODE_ENV: 'test',
      DATABASE_URL: url('TEST_RUNTIME_DATABASE_URL'),
    }),
  );
  await database.assertReady();
  const permissions = await owner.query(
    "SELECT has_table_privilege('ochuko_app','ochuko.production_batches','SELECT') AS allowed",
  );
  if (!permissions.rows[0].allowed) {
    await owner.query(
      'GRANT SELECT ON ochuko.production_batches TO ochuko_app',
    );
    granted = true;
  }
  for (const id of [a, b])
    await owner.query(
      "INSERT INTO ochuko.organizations(id,legal_name,organization_type,country_code,email,address) VALUES ($1,'BATCH READ TEST','manufacturer','NG',$2,'{}')",
      [id, id + '@example.invalid'],
    );
  await owner.query(
    'INSERT INTO ochuko.product_categories(id,code,name) VALUES ($1,$2,\'{"en":"BATCH TEST CATEGORY"}\')',
    [category, category],
  );
  for (const [id, org] of [
    [productA, a],
    [alternate, a],
    [productB, b],
  ])
    await owner.query(
      "INSERT INTO ochuko.products(id,owner_organization_id,manufacturer_organization_id,category_id,country_of_origin) VALUES ($1,$2,$2,$3,'NG')",
      [id, org, category],
    );
  await owner.query(
    "INSERT INTO ochuko.organization_facilities(id,organization_id,name,facility_type,address) VALUES ($1,$2,'BATCH TEST FACILITY','warehouse','{}')",
    [facility, a],
  );
});
beforeEach(async () => {
  await clean();
});
afterAll(async () => {
  await database?.onModuleDestroy();
  if (owner) {
    await clean();
    await owner.query('DELETE FROM ochuko.products WHERE id=ANY($1::uuid[])', [
      [productA, productB, alternate],
    ]);
    await owner.query(
      'DELETE FROM ochuko.organization_facilities WHERE id=$1',
      [facility],
    );
    await owner.query('DELETE FROM ochuko.product_categories WHERE id=$1', [
      category,
    ]);
    await owner.query(
      'DELETE FROM ochuko.organizations WHERE id=ANY($1::uuid[])',
      [[a, b]],
    );
    if (granted)
      await owner.query(
        'REVOKE SELECT ON ochuko.production_batches FROM ochuko_app',
      );
    await owner.end();
  }
});
it('returns a schema-valid empty default page', async () => {
  const result = await database.tenantTransaction(a, (tx) => listBatches(tx));
  expect(validate(result)).toBe(true);
  expect(result).toEqual({ items: [], page: { limit: 20, hasMore: false } });
});
it('maps exact safe bigint quantities, date-only strings and optional facility without QA metadata', async () => {
  const id = await seed(
    a,
    productA,
    'released',
    String(Number.MAX_SAFE_INTEGER),
  );
  await seed(b, productB);
  const result = await database.tenantTransaction(a, (tx) => listBatches(tx));
  expect(validate(result)).toBe(true);
  expect(result.items).toHaveLength(1);
  expect(result.items[0]).toMatchObject({
    id,
    productId: productA,
    status: 'released',
    plannedQuantity: Number.MAX_SAFE_INTEGER,
    manufactureDate: '2024-02-29',
    expiryDate: '2026-12-31',
    facilityId: facility,
  });
  expect(JSON.stringify(result)).not.toMatch(
    /qualityReleased|ownerOrganization|serializedQuantity|createdAt/,
  );
});
it('combines exact product/status filters under the same owner RLS', async () => {
  const expected = await seed(a, productA, 'released');
  await seed(a, productA, 'draft');
  await seed(a, alternate, 'released');
  await seed(b, productB, 'released');
  const result = await database.tenantTransaction(a, (tx) =>
    listBatches(tx, { productId: productA, status: 'released' }),
  );
  expect(result.items.map((r) => r.id)).toEqual([expected]);
  for (const query of [
    { productId: productB },
    { status: 'unknown' },
    { status: "released' OR 1=1 --" },
  ])
    expect(
      (await database.tenantTransaction(a, (tx) => listBatches(tx, query)))
        .items,
    ).toEqual([]);
});
it('traverses complete UUID keyset pages without gaps, duplicates or foreign rows', async () => {
  const ids: string[] = [];
  for (let i = 0; i < 7; i++) ids.push(await seed());
  for (let i = 0; i < 3; i++) await seed(b, productB);
  let cursor: string | undefined;
  const seen: string[] = [];
  for (let page = 0; page < 4; page++) {
    const result = await database.tenantTransaction(a, (tx) =>
      listBatches(tx, { limit: '2', ...(cursor ? { cursor } : {}) }),
    );
    expect(validate(result)).toBe(true);
    seen.push(...result.items.map((r) => r.id));
    expect(result.page.hasMore).toBe(page < 3);
    cursor = result.page.nextCursor;
  }
  expect(seen).toEqual(ids.sort());
  expect(new Set(seen).size).toBe(7);
  expect(cursor).toBeUndefined();
});
it('caps responses at 200 with one lookahead row', async () => {
  await owner.query(
    `INSERT INTO ochuko.production_batches(owner_organization_id,product_id,batch_number,planned_quantity)
 SELECT $1,$2,'BULK-BATCH-'||n,1 FROM generate_series(1,201)n`,
    [a, productA],
  );
  const first = await database.tenantTransaction(a, (tx) =>
    listBatches(tx, { limit: '200' }),
  );
  expect(first.items).toHaveLength(200);
  expect(first.page.hasMore).toBe(true);
  const last = await database.tenantTransaction(a, (tx) =>
    listBatches(tx, { limit: '200', cursor: first.page.nextCursor }),
  );
  expect(last.items).toHaveLength(1);
  expect(last.page.hasMore).toBe(false);
  expect(new Set([...first.items, ...last.items].map((r) => r.id)).size).toBe(
    201,
  );
  expect(last.items[0]).not.toHaveProperty('manufactureDate');
});
it('denies no-context and foreign reads even with a forged valid continuation', async () => {
  await seed();
  const foreign = await seed(b, productB);
  const flags = await owner.query(
    "SELECT relrowsecurity,relforcerowsecurity FROM pg_class WHERE oid='ochuko.production_batches'::regclass",
  );
  expect(flags.rows[0]).toEqual({
    relrowsecurity: true,
    relforcerowsecurity: true,
  });
  expect(
    (await database.drizzleTransaction((tx) => listBatches(tx))).items,
  ).toEqual([]);
  const cursor = Buffer.from(
    JSON.stringify({ v: 1, resource: 'batches', after: foreign }),
  ).toString('base64url');
  const result = await database.tenantTransaction(a, (tx) =>
    listBatches(tx, { cursor }),
  );
  expect(result.items.every((r) => r.productId === productA)).toBe(true);
  const direct = await database.tenantTransaction(a, (tx) =>
    tx.execute(
      sql`SELECT id FROM ochuko.production_batches WHERE owner_organization_id=${b}::uuid`,
    ),
  );
  expect(direct.rows).toEqual([]);
});
it('fails explicitly on unsafe bigint values and clears context after rollback', async () => {
  await seed(a, productA, 'draft', '9007199254740992');
  await expect(
    database.tenantTransaction(a, (tx) => listBatches(tx)),
  ).rejects.toThrow('cannot be represented exactly');
  expect(
    (await database.drizzleTransaction((tx) => listBatches(tx))).items,
  ).toEqual([]);
});
it('isolates simultaneous owner contexts and preserves read-only permissions', async () => {
  await seed();
  await seed(b, productB);
  await Promise.all(
    Array.from({ length: 20 }, async (_, i) => {
      const org = i % 2 ? a : b,
        product = i % 2 ? productA : productB;
      const result = await database.tenantTransaction(org, (tx) =>
        listBatches(tx),
      );
      expect(result.items).toHaveLength(1);
      expect(result.items[0]?.productId).toBe(product);
    }),
  );
  expect(
    (await database.drizzleTransaction((tx) => listBatches(tx))).items,
  ).toEqual([]);
  await expect(
    database.tenantTransaction(a, (tx) =>
      tx.execute(sql`UPDATE ochuko.production_batches SET status='released'`),
    ),
  ).rejects.toBeDefined();
});
