import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { getTableConfig } from 'drizzle-orm/pg-core';
import { Client } from 'pg';
import { readConfig } from '../src/config/config';
import { Database } from '../src/database/database.module';
import * as schema from '../src/database/schema';

const organizationA = randomUUID();
const organizationB = randomUUID();
const category = randomUUID();
let owner: Client;
let database: Database;
const granted: string[] = [];

function testUrl(value: string | undefined): string {
  if (!value || new URL(value).pathname !== '/ochuko_test') {
    throw new Error('Drizzle tests require isolated ochuko_test URLs');
  }
  return value;
}

beforeAll(async () => {
  owner = new Client({
    connectionString: testUrl(process.env.TEST_DATABASE_URL),
  });
  await owner.connect();
  database = new Database(
    readConfig({
      NODE_ENV: 'test',
      DATABASE_URL: testUrl(process.env.TEST_RUNTIME_DATABASE_URL),
    }),
  );
  await database.assertReady();
  for (const privilege of ['SELECT', 'INSERT']) {
    const result = await owner.query(
      "SELECT has_table_privilege('ochuko_app','ochuko.products',$1) AS allowed",
      [privilege],
    );
    if (!result.rows[0].allowed) {
      await owner.query(`GRANT ${privilege} ON ochuko.products TO ochuko_app`);
      granted.push(privilege);
    }
  }
  const db = drizzle(owner, { schema });
  await db.insert(schema.organizations).values([
    {
      id: organizationA,
      legalName: 'Drizzle fixture A',
      organizationType: 'manufacturer',
      countryCode: 'NG',
      email: 'DrizzleA@example.invalid',
      address: { city: 'Fixture' },
    },
    {
      id: organizationB,
      legalName: 'Drizzle fixture B',
      organizationType: 'manufacturer',
      countryCode: 'NG',
      email: 'DrizzleB@example.invalid',
      address: {},
    },
  ]);
  await db
    .insert(schema.productCategories)
    .values({ id: category, code: category, name: { en: 'Fixture' } });
  await db
    .insert(schema.products)
    .values([product(organizationA), product(organizationB)]);
});

afterAll(async () => {
  await database?.onModuleDestroy();
  if (owner) {
    await owner.query(
      'DELETE FROM ochuko.products WHERE owner_organization_id = ANY($1::uuid[])',
      [[organizationA, organizationB]],
    );
    await owner.query('DELETE FROM ochuko.product_categories WHERE id=$1', [
      category,
    ]);
    await owner.query(
      'DELETE FROM ochuko.organizations WHERE id=ANY($1::uuid[])',
      [[organizationA, organizationB]],
    );
    for (const privilege of granted)
      await owner.query(
        `REVOKE ${privilege} ON ochuko.products FROM ochuko_app`,
      );
    await owner.end();
  }
});

function product(organizationId: string) {
  return {
    ownerOrganizationId: organizationId,
    manufacturerOrganizationId: organizationId,
    categoryId: category,
    countryOfOrigin: 'NG',
  };
}

it('keeps all mapped SQL column names, types, nullability and defaults aligned with migrations', async () => {
  for (const table of Object.values(schema)) {
    const config = getTableConfig(table);
    const result = await owner.query(
      `SELECT a.attname AS name, format_type(a.atttypid,a.atttypmod) AS type,
      a.attnotnull AS required, a.atthasdef AS defaulted
      FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname=$1 AND c.relname=$2 AND a.attnum>0 AND NOT a.attisdropped
      ORDER BY a.attname`,
      [config.schema, config.name],
    );
    const mapped = config.columns
      .map((column) => ({
        name: column.name,
        type: column.getSQLType().replace(/^char\(/, 'character('),
        required: column.notNull,
        defaulted: column.hasDefault,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
    expect(mapped).toEqual(result.rows);
  }
  const db = drizzle(owner, { schema });
  const [organization] = await db
    .select()
    .from(schema.organizations)
    .where(eq(schema.organizations.id, organizationA));
  expect(organization).toMatchObject({
    address: { city: 'Fixture' },
    onboardingStatus: 'draft',
    evidenceLevel: 0,
  });
  expect(organization?.createdAt).toBeInstanceOf(Date);
  const email = await owner.query(
    'SELECT id FROM ochuko.organizations WHERE email=$1',
    ['drizzlea@example.invalid'],
  );
  expect(email.rows).toContainEqual({ id: organizationA });
});

it('fails closed without context and rejects cross-tenant reads and writes', async () => {
  expect(
    await database.drizzleTransaction((tx) =>
      tx.select().from(schema.products),
    ),
  ).toEqual([]);
  const rows = await database.tenantTransaction(organizationA, (tx) =>
    tx.select().from(schema.products),
  );
  expect(rows).toHaveLength(1);
  expect(rows[0]?.ownerOrganizationId).toBe(organizationA);
  expect(
    await database.tenantTransaction(organizationA, (tx) =>
      tx
        .select()
        .from(schema.products)
        .where(eq(schema.products.ownerOrganizationId, organizationB)),
    ),
  ).toEqual([]);
  await expect(
    database.tenantTransaction(organizationA, (tx) =>
      tx.insert(schema.products).values(product(organizationB)),
    ),
  ).rejects.toMatchObject({ cause: { code: '42501' } });
  expect(
    await database.drizzleTransaction((tx) =>
      tx.select().from(schema.products),
    ),
  ).toEqual([]);
});

it('commits typed writes and rolls back a mutation when its use case fails', async () => {
  const committed = randomUUID();
  await database.tenantTransaction(organizationA, (tx) =>
    tx
      .insert(schema.products)
      .values({ ...product(organizationA), id: committed }),
  );
  expect(
    (
      await owner.query('SELECT id FROM ochuko.products WHERE id=$1', [
        committed,
      ])
    ).rowCount,
  ).toBe(1);
  const rolledBack = randomUUID();
  await expect(
    database.tenantTransaction(organizationA, async (tx) => {
      await tx
        .insert(schema.products)
        .values({ ...product(organizationA), id: rolledBack });
      throw new Error('Fixture use case failed');
    }),
  ).rejects.toThrow('Fixture use case failed');
  expect(
    (
      await owner.query('SELECT id FROM ochuko.products WHERE id=$1', [
        rolledBack,
      ])
    ).rowCount,
  ).toBe(0);
});

it('keeps simultaneous tenant contexts separate and clears context on a reused connection', async () => {
  await Promise.all(
    Array.from({ length: 20 }, async (_, index) => {
      const id = index % 2 ? organizationA : organizationB;
      const rows = await database.tenantTransaction(id, async (tx) => {
        await tx.execute(sql`select pg_sleep(0.01)`);
        return tx.select().from(schema.products);
      });
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.every((row) => row.ownerOrganizationId === id)).toBe(true);
    }),
  );
  const scoped = await database.tenantTransaction(organizationA, (tx) =>
    tx.execute<{ pid: number }>(sql`select pg_backend_pid() as pid`),
  );
  const cleared = await database.drizzleTransaction((tx) =>
    tx.execute<{ pid: number; tenant: string | null }>(
      sql`select pg_backend_pid() as pid, nullif(current_setting('app.current_organization_id',true),'') as tenant`,
    ),
  );
  expect(cleared.rows[0]?.pid).toBe(scoped.rows[0]?.pid);
  expect(cleared.rows[0]?.tenant).toBeNull();
});

it('preserves the existing raw SQL transaction entry point', async () => {
  const result = await database.transaction((client) =>
    client.query('SELECT current_database() AS name'),
  );
  expect(result.rows[0]?.name).toBe('ochuko_test');
});
