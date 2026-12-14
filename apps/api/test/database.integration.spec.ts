import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Client } from 'pg';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { CONFIG, readConfig } from '../src/config/config';
import { Database } from '../src/database/database.module';
import { setUpHttp } from '../src/setup';

function testUrl(value: string | undefined): string {
  if (!value || new URL(value).pathname !== '/ochuko_test') {
    throw new Error(
      'TEST_DATABASE_URL and TEST_RUNTIME_DATABASE_URL must target ochuko_test',
    );
  }
  return value;
}

let owner: Client;
let app: NestExpressApplication;

beforeAll(async () => {
  const runtimeUrl = testUrl(process.env.TEST_RUNTIME_DATABASE_URL);
  owner = new Client({
    connectionString: testUrl(process.env.TEST_DATABASE_URL),
    connectionTimeoutMillis: 3000,
  });
  await owner.connect();
  const databaseName = await owner.query('SELECT current_database() AS name');
  expect(databaseName.rows[0]?.name).toBe('ochuko_test');
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(CONFIG)
    .useValue(readConfig({ NODE_ENV: 'test', DATABASE_URL: runtimeUrl }))
    .compile();
  app = module.createNestApplication<NestExpressApplication>({ logger: false });
  setUpHttp(app);
  await app.init();
});

afterAll(async () => {
  await app?.close();
  await owner?.end();
});

it('connects as the non-owner runtime role and serves the account-free unavailable result', async () => {
  await expect(app.get(Database).assertReady()).resolves.toBeUndefined();
  await expect(
    app
      .get(Database)
      .transaction((db) => db.query('SELECT current_database() AS name')),
  ).resolves.toMatchObject({ rows: [{ name: 'ochuko_test' }] });
  await request(app.getHttpServer())
    .get('/v1/public/verify/fixture-code')
    .expect(503);
});

it('forces RLS on required tenant relations and isolates products across two tenants', async () => {
  await owner.query('BEGIN');
  try {
    const enforced = await owner.query(`
      SELECT relname FROM pg_class JOIN pg_namespace n ON n.oid = relnamespace
      WHERE nspname = 'ochuko' AND relforcerowsecurity AND relrowsecurity
    `);
    expect(
      enforced.rows.map((row: { relname: string }) => row.relname),
    ).toEqual(
      expect.arrayContaining([
        'organizations',
        'evidence_documents',
        'products',
        'product_versions',
        'production_batches',
        'serialization_jobs',
        'serialized_items',
        'aggregation_units',
        'import_consignments',
        'impact_metrics',
      ]),
    );
    const first = randomUUID();
    const second = randomUUID();
    const category = randomUUID();
    await owner.query(
      `
      INSERT INTO ochuko.organizations(id, legal_name, organization_type, country_code, email, address)
      VALUES ($1, 'Fixture A', 'manufacturer', 'NG', 'a@example.invalid', '{}'),
             ($2, 'Fixture B', 'manufacturer', 'NG', 'b@example.invalid', '{}')
    `,
      [first, second],
    );
    await owner.query(
      "INSERT INTO ochuko.product_categories(id, code, name) VALUES ($1, $2, '{}')",
      [category, category],
    );
    await owner.query(
      `
      INSERT INTO ochuko.products(owner_organization_id, manufacturer_organization_id, category_id, country_of_origin)
      VALUES ($1, $1, $3, 'NG'), ($2, $2, $3, 'NG')
    `,
      [first, second, category],
    );
    await owner.query('GRANT SELECT, INSERT ON ochuko.products TO ochuko_app');
    await owner.query('SET LOCAL ROLE ochuko_app');
    const select = 'SELECT owner_organization_id FROM ochuko.products';
    expect((await owner.query(select)).rows).toEqual([]);
    await owner.query(
      "SELECT set_config('app.current_organization_id', $1, true)",
      [first],
    );
    expect((await owner.query(select)).rows).toEqual([
      { owner_organization_id: first },
    ]);
    await expect(
      owner.query(
        `
      INSERT INTO ochuko.products(owner_organization_id, manufacturer_organization_id, category_id, country_of_origin)
      VALUES ($1, $1, $2, 'NG')
    `,
        [second, category],
      ),
    ).rejects.toMatchObject({ code: '42501' });
  } finally {
    await owner.query('ROLLBACK');
  }
});
