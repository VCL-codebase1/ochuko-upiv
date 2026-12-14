import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Client } from 'pg';
import { sql } from 'drizzle-orm';
import { parse } from 'yaml';
import Ajv2020 from 'ajv/dist/2020';
import { Database } from '../src/database/database.module';
import { readConfig } from '../src/config/config';
import { listProducts } from '../src/modules/products/product-list';

const a = randomUUID(),
  b = randomUUID(),
  category = randomUUID();
const granted: string[] = [];
let owner: Client;
let database: Database;
const spec = parse(
  readFileSync(resolve('../../contracts/openapi/openapi.yaml'), 'utf8'),
  // The trusted maintained spec reuses response aliases across 119 operations.
  { maxAliasCount: 10000 },
);
const ajv = new Ajv2020({ validateFormats: false, strict: false });
ajv.addSchema(spec, 'https://product-db.invalid/contract');
const validate = ajv.getSchema(
  'https://product-db.invalid/contract#/components/schemas/PageProducts',
)!;
function testUrl(name: string) {
  const value = process.env[name];
  if (!value || new URL(value).pathname !== '/ochuko_test')
    throw new Error('Product fixtures require isolated ochuko_test');
  return value;
}
async function seed(
  org = a,
  status = 'draft',
  gtin: string | null = null,
  current = 2,
  withVersion = true,
) {
  const id = randomUUID();
  await owner.query(
    `INSERT INTO ochuko.products(id,owner_organization_id,manufacturer_organization_id,category_id,country_of_origin,status,gtin,current_version)
  VALUES ($1,$2,$3,$4,'NG',$5,$6,$7)`,
    [id, org, org === a ? b : org, category, status, gtin, current],
  );
  if (withVersion) {
    await owner.query(
      `INSERT INTO ochuko.product_versions(product_id,version_number,name,brand,status,description,declared_claims)
   VALUES ($1,$2,'CURRENT TEST NAME',NULL,'draft','private current description','{"private":"claim"}')`,
      [id, current],
    );
    if (current > 1)
      await owner.query(
        "INSERT INTO ochuko.product_versions(product_id,version_number,name,brand,status) VALUES ($1,1,'OLD TEST NAME','OLD BRAND','superseded')",
        [id],
      );
  }
  return id;
}
async function clean() {
  await owner.query(
    'DELETE FROM ochuko.product_versions WHERE product_id IN (SELECT id FROM ochuko.products WHERE owner_organization_id=ANY($1::uuid[]))',
    [[a, b]],
  );
  await owner.query(
    'DELETE FROM ochuko.products WHERE owner_organization_id=ANY($1::uuid[])',
    [[a, b]],
  );
}
beforeAll(async () => {
  owner = new Client({ connectionString: testUrl('TEST_DATABASE_URL') });
  await owner.connect();
  database = new Database(
    readConfig({
      NODE_ENV: 'test',
      DATABASE_URL: testUrl('TEST_RUNTIME_DATABASE_URL'),
    }),
  );
  await database.assertReady();
  for (const table of ['products', 'product_versions']) {
    const result = await owner.query(
      "SELECT has_table_privilege('ochuko_app',$1,'SELECT') AS allowed",
      ['ochuko.' + table],
    );
    if (!result.rows[0].allowed) {
      await owner.query(`GRANT SELECT ON ochuko.${table} TO ochuko_app`);
      granted.push(table);
    }
  }
  for (const id of [a, b])
    await owner.query(
      "INSERT INTO ochuko.organizations(id,legal_name,organization_type,country_code,email,address) VALUES ($1,'PRODUCT READ TEST','manufacturer','NG',$2,'{}')",
      [id, id + '@example.invalid'],
    );
  await owner.query(
    'INSERT INTO ochuko.product_categories(id,code,name) VALUES ($1,$2,\'{"en":"PRODUCT TEST CATEGORY"}\')',
    [category, category],
  );
});
beforeEach(async () => {
  await clean();
});
afterAll(async () => {
  await database?.onModuleDestroy();
  if (owner) {
    await clean();
    await owner.query('DELETE FROM ochuko.product_categories WHERE id=$1', [
      category,
    ]);
    await owner.query(
      'DELETE FROM ochuko.organizations WHERE id=ANY($1::uuid[])',
      [[a, b]],
    );
    for (const table of granted)
      await owner.query(`REVOKE SELECT ON ochuko.${table} FROM ochuko_app`);
    await owner.end();
  }
});
it('returns an empty schema-valid page within a supplied tenant transaction', async () => {
  const result = await database.tenantTransaction(a, (tx) => listProducts(tx));
  expect(validate(result)).toBe(true);
  expect(result).toEqual({ items: [], page: { limit: 20, hasMore: false } });
});
it('joins exactly current_version, maps owner scope and omits private version data', async () => {
  const id = await seed(a, 'under_review', '00001234567890');
  await seed(b, 'approved');
  const result = await database.tenantTransaction(a, (tx) => listProducts(tx));
  expect(validate(result)).toBe(true);
  expect(result.items).toHaveLength(1);
  expect(result.items[0]).toMatchObject({
    id,
    organizationId: a,
    manufacturerOrganizationId: b,
    name: 'CURRENT TEST NAME',
    currentVersion: 2,
    status: 'under_review',
    gtin: '00001234567890',
    categoryId: category,
  });
  expect(result.items[0]).not.toHaveProperty('brand');
  expect(result.items[0]?.createdAt).toMatch(/Z$/);
  expect(JSON.stringify(result)).not.toMatch(
    /private|description|declaredClaims|OLD TEST NAME|OLD BRAND/,
  );
});
it('combines exact status and GTIN filters without losing leading zeros or widening unknown inputs', async () => {
  const expected = await seed(a, 'approved', '0001');
  await seed(a, 'draft', '0001');
  await seed(a, 'approved', 'different');
  await seed(b, 'approved', '0001');
  const result = await database.tenantTransaction(a, (tx) =>
    listProducts(tx, { status: 'approved', gtin: '0001' }),
  );
  expect(result.items.map((p) => p.id)).toEqual([expected]);
  for (const query of [
    { status: 'unknown-status' },
    { gtin: '1' },
    { status: "approved' OR 1=1 --" },
    { gtin: "' OR 1=1 --" },
  ]) {
    const empty = await database.tenantTransaction(a, (tx) =>
      listProducts(tx, query),
    );
    expect(empty.items).toEqual([]);
  }
});
it('keyset-pages all tenant rows without duplicates, gaps or foreign-tenant rows', async () => {
  const ids: string[] = [];
  for (let i = 0; i < 7; i++) ids.push(await seed());
  for (let i = 0; i < 3; i++) await seed(b);
  let cursor: string | undefined;
  const seen: string[] = [];
  let firstCursor: string | undefined;
  for (let page = 0; page < 4; page++) {
    const result = await database.tenantTransaction(a, (tx) =>
      listProducts(tx, { limit: '2', ...(cursor ? { cursor } : {}) }),
    );
    expect(validate(result)).toBe(true);
    seen.push(...result.items.map((p) => p.id));
    expect(result.page.hasMore).toBe(page < 3);
    cursor = result.page.nextCursor;
    if (page === 0) firstCursor = cursor;
  }
  expect(seen).toEqual(ids.sort());
  expect(new Set(seen).size).toBe(7);
  expect(cursor).toBeUndefined();
  const foreign = await database.tenantTransaction(b, (tx) =>
    listProducts(tx, { cursor: firstCursor }),
  );
  expect(
    foreign.items.every((p) => p.organizationId === b && !ids.includes(p.id)),
  ).toBe(true);
});
it('enforces the contract maximum 200 using a single lookahead and terminal continuation', async () => {
  await owner.query(
    `WITH inserted AS (
  INSERT INTO ochuko.products(owner_organization_id,manufacturer_organization_id,category_id,country_of_origin)
  SELECT $1,$1,$2,'NG' FROM generate_series(1,201) RETURNING id)
  INSERT INTO ochuko.product_versions(product_id,version_number,name) SELECT id,1,'BULK TEST NAME' FROM inserted`,
    [a, category],
  );
  const first = await database.tenantTransaction(a, (tx) =>
    listProducts(tx, { limit: '200' }),
  );
  expect(first.items).toHaveLength(200);
  expect(first.page.hasMore).toBe(true);
  const last = await database.tenantTransaction(a, (tx) =>
    listProducts(tx, { limit: '200', cursor: first.page.nextCursor }),
  );
  expect(last.items).toHaveLength(1);
  expect(last.page.hasMore).toBe(false);
  expect(new Set([...first.items, ...last.items].map((p) => p.id)).size).toBe(
    201,
  );
});
it('fails explicitly on a missing current version and clears context after rollback', async () => {
  await seed(a, 'draft', null, 2, false);
  await expect(
    database.tenantTransaction(a, (tx) => listProducts(tx)),
  ).rejects.toThrow('Current product version is unavailable');
  expect(
    (await database.drizzleTransaction((tx) => listProducts(tx))).items,
  ).toEqual([]);
});
it('forces RLS on both parent and version rows, denying missing context and direct foreign-version reads', async () => {
  const own = await seed(a),
    foreign = await seed(b);
  const flags = await owner.query(
    "SELECT relrowsecurity,relforcerowsecurity FROM pg_class WHERE oid IN ('ochuko.products'::regclass,'ochuko.product_versions'::regclass)",
  );
  expect(flags.rows).toHaveLength(2);
  expect(
    flags.rows.every((r) => r.relrowsecurity && r.relforcerowsecurity),
  ).toBe(true);
  expect(
    (await database.drizzleTransaction((tx) => listProducts(tx))).items,
  ).toEqual([]);
  const noContext = await database.drizzleTransaction((tx) =>
    tx.execute(sql`SELECT id FROM ochuko.product_versions`),
  );
  expect(noContext.rows).toEqual([]);
  const versions = await database.tenantTransaction(a, (tx) =>
    tx.execute<{ product_id: string }>(
      sql`SELECT product_id FROM ochuko.product_versions`,
    ),
  );
  expect(versions.rows).toHaveLength(2);
  expect(versions.rows.every((r) => r.product_id === own)).toBe(true);
  const denied = await database.tenantTransaction(a, (tx) =>
    tx.execute(
      sql`SELECT id FROM ochuko.product_versions WHERE product_id=${foreign}::uuid`,
    ),
  );
  expect(denied.rows).toEqual([]);
});
it('isolates simultaneous tenant lists and does not persist tenant context on reuse', async () => {
  await seed(a);
  await seed(b);
  await Promise.all(
    Array.from({ length: 20 }, async (_, i) => {
      const org = i % 2 ? a : b;
      const result = await database.tenantTransaction(org, (tx) =>
        listProducts(tx),
      );
      expect(result.items).toHaveLength(1);
      expect(result.items[0]?.organizationId).toBe(org);
    }),
  );
  const cleared = await database.drizzleTransaction((tx) =>
    tx.execute<{ tenant: string | null }>(
      sql`SELECT nullif(current_setting('app.current_organization_id',true),'') AS tenant`,
    ),
  );
  expect(cleared.rows[0]?.tenant).toBeNull();
  expect(
    (await database.drizzleTransaction((tx) => listProducts(tx))).items,
  ).toEqual([]);
});
it('does not grant runtime version mutation capabilities', async () => {
  const id = await seed(a);
  await expect(
    database.tenantTransaction(a, (tx) =>
      tx.execute(
        sql`UPDATE ochuko.product_versions SET name='tampered' WHERE product_id=${id}::uuid`,
      ),
    ),
  ).rejects.toBeDefined();
  const result = await owner.query(
    'SELECT name FROM ochuko.product_versions WHERE product_id=$1 AND version_number=2',
    [id],
  );
  expect(result.rows[0].name).toBe('CURRENT TEST NAME');
});
