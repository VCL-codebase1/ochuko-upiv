import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Client } from 'pg';
import { sql } from 'drizzle-orm';
import { parse } from 'yaml';
import Ajv2020 from 'ajv/dist/2020';
import { Database } from '../src/database/database.module';
import { readConfig } from '../src/config/config';
import { getOrganization } from '../src/modules/organizations/organization-profile';

const a = randomUUID(),
  b = randomUUID();
const columns = [
  'id',
  'legal_name',
  'display_name',
  'organization_type',
  'onboarding_status',
  'registration_number',
  'country_code',
  'evidence_level',
  'created_at',
  'updated_at',
];
const granted: string[] = [];
let owner: Client;
let database: Database;
const spec = parse(
  readFileSync(resolve('../../contracts/openapi/openapi.yaml'), 'utf8'),
  { maxAliasCount: 10000 },
);
const ajv = new Ajv2020({ validateFormats: false, strict: false });
ajv.addSchema(spec, 'https://org-db.invalid/contract');
const validate = ajv.getSchema(
  'https://org-db.invalid/contract#/components/schemas/Organization',
)!;
function url(name: string) {
  const value = process.env[name];
  if (!value || new URL(value).pathname !== '/ochuko_test')
    throw new Error('Organization fixtures require ochuko_test');
  return value;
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
  for (const column of columns) {
    const result = await owner.query(
      "SELECT has_column_privilege('ochuko_app','ochuko.organizations',$1,'SELECT') AS allowed",
      [column],
    );
    if (!result.rows[0].allowed) {
      await owner.query(
        `GRANT SELECT (${column}) ON ochuko.organizations TO ochuko_app`,
      );
      granted.push(column);
    }
  }
  for (const id of [a, b])
    await owner.query(
      `INSERT INTO ochuko.organizations(id,legal_name,display_name,organization_type,country_code,email,phone,website,address,registration_number,evidence_level)
 VALUES ($1,'ORG PROFILE FIXTURE','DISPLAY FIXTURE','manufacturer','NG',$2,'private-phone','https://private.example.invalid','{"private":"address"}','0000123',2)`,
      [id, id + '@example.invalid'],
    );
});
afterAll(async () => {
  await database?.onModuleDestroy();
  if (owner) {
    await owner.query(
      'DELETE FROM ochuko.organizations WHERE id=ANY($1::uuid[])',
      [[a, b]],
    );
    for (const column of granted)
      await owner.query(
        `REVOKE SELECT (${column}) ON ochuko.organizations FROM ochuko_app`,
      );
    await owner.end();
  }
});
it('returns a schema-valid own profile with exact renamed fields and no private contact data', async () => {
  const result = await database.tenantTransaction(a, (tx) =>
    getOrganization(tx, a),
  );
  expect(validate(result)).toBe(true);
  expect(result).toMatchObject({
    id: a,
    legalName: 'ORG PROFILE FIXTURE',
    displayName: 'DISPLAY FIXTURE',
    type: 'manufacturer',
    status: 'draft',
    registrationNumber: '0000123',
    countryCode: 'NG',
    evidenceLevel: 2,
  });
  expect(JSON.stringify(result)).not.toMatch(
    /email|phone|address|website|approvedAt|private|example.invalid/,
  );
  expect(result?.createdAt).toMatch(/Z$/);
});
it('fails closed without context and does not reveal foreign or missing organizations', async () => {
  expect(
    await database.drizzleTransaction((tx) => getOrganization(tx, a)),
  ).toBeUndefined();
  expect(
    await database.tenantTransaction(a, (tx) => getOrganization(tx, b)),
  ).toBeUndefined();
  expect(
    await database.tenantTransaction(a, (tx) =>
      getOrganization(tx, randomUUID()),
    ),
  ).toBeUndefined();
  expect(
    (await database.tenantTransaction(b, (tx) => getOrganization(tx, b)))?.id,
  ).toBe(b);
});
it('forces organization RLS and protects direct profile-column reads', async () => {
  const flags = await owner.query(
    "SELECT relrowsecurity,relforcerowsecurity FROM pg_class WHERE oid='ochuko.organizations'::regclass",
  );
  expect(flags.rows[0]).toEqual({
    relrowsecurity: true,
    relforcerowsecurity: true,
  });
  const noContext = await database.drizzleTransaction((tx) =>
    tx.execute(sql`SELECT id FROM ochuko.organizations`),
  );
  expect(noContext.rows).toEqual([]);
  const scoped = await database.tenantTransaction(a, (tx) =>
    tx.execute<{ id: string }>(sql`SELECT id FROM ochuko.organizations`),
  );
  expect(scoped.rows).toEqual([{ id: a }]);
  const foreign = await database.tenantTransaction(a, (tx) =>
    tx.execute(sql`SELECT id FROM ochuko.organizations WHERE id=${b}::uuid`),
  );
  expect(foreign.rows).toEqual([]);
});
it('uses column-level read privileges that cannot read contact fields or mutate onboarding state', async () => {
  for (const query of [
    sql`SELECT email FROM ochuko.organizations`,
    sql`SELECT address FROM ochuko.organizations`,
    sql`SELECT * FROM ochuko.organizations`,
    sql`UPDATE ochuko.organizations SET onboarding_status='approved'`,
  ])
    await expect(
      database.tenantTransaction(a, (tx) => tx.execute(query)),
    ).rejects.toBeDefined();
  expect(
    (await database.tenantTransaction(a, (tx) => getOrganization(tx, a)))
      ?.status,
  ).toBe('draft');
});
it.each([
  'draft',
  'submitted',
  'under_review',
  'approved',
  'rejected',
  'suspended',
  'withdrawn',
])(
  'returns stored onboarding state %s without granting permissions from it',
  async (status) => {
    await owner.query(
      'UPDATE ochuko.organizations SET onboarding_status=$1 WHERE id=$2',
      [status, a],
    );
    const result = await database.tenantTransaction(a, (tx) =>
      getOrganization(tx, a),
    );
    expect(result?.status).toBe(status);
    expect(validate(result)).toBe(true);
  },
);
it('omits nullable optional values in actual database output', async () => {
  await owner.query(
    'UPDATE ochuko.organizations SET display_name=NULL,registration_number=NULL WHERE id=$1',
    [a],
  );
  const result = await database.tenantTransaction(a, (tx) =>
    getOrganization(tx, a),
  );
  expect(validate(result)).toBe(true);
  expect(result).not.toHaveProperty('displayName');
  expect(result).not.toHaveProperty('registrationNumber');
});
it('isolates concurrent scopes and clears context after validation rollback', async () => {
  await Promise.all(
    Array.from({ length: 20 }, async (_, i) => {
      const own = i % 2 ? a : b,
        other = i % 2 ? b : a;
      await database.tenantTransaction(own, async (tx) => {
        expect((await getOrganization(tx, own))?.id).toBe(own);
        expect(await getOrganization(tx, other)).toBeUndefined();
      });
    }),
  );
  await expect(
    database.tenantTransaction(a, (tx) => getOrganization(tx, 'invalid')),
  ).rejects.toBeDefined();
  expect(
    await database.drizzleTransaction((tx) => getOrganization(tx, a)),
  ).toBeUndefined();
});
