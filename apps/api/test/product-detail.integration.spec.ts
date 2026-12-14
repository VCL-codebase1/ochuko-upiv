import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Client } from 'pg';
import { parse } from 'yaml';
import Ajv2020 from 'ajv/dist/2020';
import { Database } from '../src/database/database.module';
import { readConfig } from '../src/config/config';
import { getProduct } from '../src/modules/products/product-detail';

const a = randomUUID(),
  b = randomUUID(),
  category = randomUUID();
const granted: string[] = [];
let owner: Client;
let database: Database;
const spec = parse(
  readFileSync(resolve('../../contracts/openapi/openapi.yaml'), 'utf8'),
  { maxAliasCount: 10000 },
);
const ajv = new Ajv2020({ validateFormats: false, strict: false });
ajv.addSchema(spec, 'https://detail-db.invalid/contract');
const validate = ajv.getSchema(
  'https://detail-db.invalid/contract#/components/schemas/Product',
)!;
function url(name: string) {
  const value = process.env[name];
  if (!value || new URL(value).pathname !== '/ochuko_test')
    throw new Error('Product detail fixtures require ochuko_test');
  return value;
}
async function master(org = a, status = 'approved') {
  const id = randomUUID();
  await owner.query(
    `INSERT INTO ochuko.products(id,owner_organization_id,manufacturer_organization_id,category_id,country_of_origin,current_version,status,gtin)
  VALUES ($1,$2,$3,$4,'NG',2,$5,'00001234567890')`,
    [id, org, org === a ? b : org, category, status],
  );
  return id;
}
async function version(
  product: string,
  number = 2,
  status = 'approved',
  from: string | null = '-1 day',
  until: string | null = null,
) {
  await owner.query(
    `INSERT INTO ochuko.product_versions(product_id,version_number,name,brand,status,effective_from,effective_until,description,declared_claims)
 VALUES ($1,$2,$3,'DETAIL TEST BRAND',$4,CASE WHEN $5::text IS NULL THEN NULL ELSE now()+$5::interval END,
 CASE WHEN $6::text IS NULL THEN NULL ELSE now()+$6::interval END,'private detail description','{"private":"claim"}')`,
    [product, number, 'DETAIL TEST V' + number, status, from, until],
  );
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
  owner = new Client({ connectionString: url('TEST_DATABASE_URL') });
  await owner.connect();
  database = new Database(
    readConfig({
      NODE_ENV: 'test',
      DATABASE_URL: url('TEST_RUNTIME_DATABASE_URL'),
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
      "INSERT INTO ochuko.organizations(id,legal_name,organization_type,country_code,email,address) VALUES ($1,'PRODUCT DETAIL TEST','manufacturer','NG',$2,'{}')",
      [id, id + '@example.invalid'],
    );
  await owner.query(
    'INSERT INTO ochuko.product_categories(id,code,name) VALUES ($1,$2,\'{"en":"DETAIL TEST"}\')',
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
it('returns exactly the approved current pointer version with a schema-valid private-scope DTO', async () => {
  const id = await master();
  await version(id, 1);
  await version(id, 2);
  await version(id, 3);
  const other = await master();
  await version(other);
  const result = await database.tenantTransaction(a, (tx) =>
    getProduct(tx, id),
  );
  expect(validate(result)).toBe(true);
  expect(result).toMatchObject({
    id,
    organizationId: a,
    manufacturerOrganizationId: b,
    name: 'DETAIL TEST V2',
    brand: 'DETAIL TEST BRAND',
    currentVersion: 2,
    status: 'approved',
    gtin: '00001234567890',
  });
  expect(JSON.stringify(result)).not.toMatch(
    /description|private|declaredClaims|DETAIL TEST V1|DETAIL TEST V3/,
  );
});
it('does not reveal a missing or foreign product, including to its manufacturer organization', async () => {
  const id = await master();
  await version(id);
  expect(
    await database.tenantTransaction(a, (tx) => getProduct(tx, randomUUID())),
  ).toBeUndefined();
  expect(
    await database.tenantTransaction(b, (tx) => getProduct(tx, id)),
  ).toBeUndefined();
  expect(
    await database.drizzleTransaction((tx) => getProduct(tx, id)),
  ).toBeUndefined();
});
it('does not fall back to older or newer approved versions when the current pointer is absent', async () => {
  const id = await master();
  await version(id, 1);
  await version(id, 3);
  expect(
    await database.tenantTransaction(a, (tx) => getProduct(tx, id)),
  ).toBeUndefined();
});
it.each(['draft', 'submitted', 'under_review', 'rejected', 'superseded'])(
  'does not return a current version in %s state as approved',
  async (status) => {
    const id = await master();
    await version(id, 1);
    await version(id, 2, status);
    expect(
      await database.tenantTransaction(a, (tx) => getProduct(tx, id)),
    ).toBeUndefined();
  },
);
it.each([
  ['1 day', null, false],
  ['-1 day', '0 seconds', false],
  ['-2 days', '-1 day', false],
  ['0 seconds', '1 day', true],
  [null, null, true],
  [null, '1 day', true],
] as const)(
  'applies effective bounds from=%s until=%s',
  async (from, until, eligible) => {
    const id = await master();
    await version(id, 2, 'approved', from, until);
    const result = await database.tenantTransaction(a, (tx) =>
      getProduct(tx, id),
    );
    expect(Boolean(result)).toBe(eligible);
  },
);
it.each(['suspended', 'withdrawn'])(
  'preserves master lifecycle %s without declaring authenticity',
  async (status) => {
    const id = await master(a, status);
    await version(id);
    const result = await database.tenantTransaction(a, (tx) =>
      getProduct(tx, id),
    );
    expect(result?.status).toBe(status);
    expect(validate(result)).toBe(true);
  },
);
it('isolates concurrent detail reads and clears context after validation rollback', async () => {
  const own = await master(a),
    other = await master(b);
  await version(own);
  await version(other);
  await Promise.all(
    Array.from({ length: 20 }, async (_, i) => {
      const org = i % 2 ? a : b;
      const id = i % 2 ? own : other;
      const foreign = i % 2 ? other : own;
      await database.tenantTransaction(org, async (tx) => {
        expect((await getProduct(tx, id))?.organizationId).toBe(org);
        expect(await getProduct(tx, foreign)).toBeUndefined();
      });
    }),
  );
  await expect(
    database.tenantTransaction(a, (tx) => getProduct(tx, 'invalid')),
  ).rejects.toBeDefined();
  expect(
    await database.drizzleTransaction((tx) => getProduct(tx, own)),
  ).toBeUndefined();
});
