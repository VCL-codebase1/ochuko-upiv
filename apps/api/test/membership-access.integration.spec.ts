import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { readConfig } from '../src/config/config';
import { Database } from '../src/database/database.module';

function url(name: string): string {
  const value = process.env[name];
  if (!value || new URL(value).pathname !== '/ochuko_test')
    throw new Error('Membership access tests require ochuko_test');
  return value;
}

const orgA = randomUUID();
const orgB = randomUUID();
const userId = randomUUID();
const sessionId = randomUUID();
const membershipId = randomUUID();
const roleId = randomUUID();
const permissionId = randomUUID();
const code = 'integration:read';

let owner: Client;
let database: Database;

async function access(session: string, user: string, organization: string) {
  return database.transaction(async (client) => {
    const result = await client.query<{ access: unknown }>(
      'SELECT ochuko.identity_membership_access($1,$2,$3) AS access',
      [session, user, organization],
    );
    return result.rows[0]?.access;
  });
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

  await owner.query(
    `INSERT INTO ochuko.app_users(id,identity_provider,identity_subject,display_name,status)
     VALUES($1,'membership-integration',$2,'Membership Integration Fixture','active')`,
    [userId, userId],
  );
  for (const id of [orgA, orgB])
    await owner.query(
      `INSERT INTO ochuko.organizations(id,legal_name,organization_type,country_code,email,address)
       VALUES($1,'MEMBERSHIP ACCESS FIXTURE','manufacturer','NG',$2,'{}'::jsonb)`,
      [id, `${id}@example.invalid`],
    );
  await owner.query(
    `INSERT INTO ochuko.identity_sessions(id,user_id,created_at,expires_at)
     VALUES($1,$2,now(),now() + interval '1 hour')`,
    [sessionId, userId],
  );
  await owner.query(
    'INSERT INTO ochuko.permissions(id,code,description) VALUES($1,$2,$3)',
    [permissionId, code, 'Membership access integration fixture'],
  );
  await owner.query(
    `INSERT INTO ochuko.roles(id,code,name,scope_type) VALUES($1,$2,$3,'organization')`,
    [roleId, code, 'Membership integration role'],
  );
  await owner.query(
    'INSERT INTO ochuko.role_permissions(role_id,permission_id) VALUES($1,$2)',
    [roleId, permissionId],
  );
  await owner.query(
    `INSERT INTO ochuko.organization_memberships(id,organization_id,user_id,status)
     VALUES($1,$2,$3,'active')`,
    [membershipId, orgA, userId],
  );
  await owner.query(
    'INSERT INTO ochuko.membership_roles(membership_id,role_id) VALUES($1,$2)',
    [membershipId, roleId],
  );
});

afterAll(async () => {
  await database?.onModuleDestroy();
  if (owner) {
    await owner.query(
      'DELETE FROM ochuko.membership_roles WHERE membership_id=$1',
      [membershipId],
    );
    await owner.query('DELETE FROM ochuko.role_permissions WHERE role_id=$1', [
      roleId,
    ]);
    await owner.query(
      'DELETE FROM ochuko.organization_memberships WHERE id=$1',
      [membershipId],
    );
    await owner.query('DELETE FROM ochuko.roles WHERE id=$1', [roleId]);
    await owner.query('DELETE FROM ochuko.permissions WHERE id=$1', [
      permissionId,
    ]);
    await owner.query('DELETE FROM ochuko.identity_sessions WHERE user_id=$1', [
      userId,
    ]);
    await owner.query('DELETE FROM ochuko.app_users WHERE id=$1', [userId]);
    await owner.query(
      'DELETE FROM ochuko.organizations WHERE id=ANY($1::uuid[])',
      [[orgA, orgB]],
    );
    await owner.end();
  }
});

it('returns active membership and only the permissions of the selected organization', async () => {
  expect(await access(sessionId, userId, orgA)).toEqual({
    principalId: userId,
    organizationId: orgA,
    active: true,
    permissions: [code],
  });
  expect(await access(sessionId, userId, orgB)).toEqual({
    principalId: userId,
    organizationId: orgB,
    active: false,
    permissions: [],
  });
});

it('fails closed for unknown, revoked or expired sessions and inactive users', async () => {
  expect(await access(randomUUID(), userId, orgA)).toBeNull();
  const revoked = randomUUID();
  await owner.query(
    `INSERT INTO ochuko.identity_sessions(id,user_id,created_at,expires_at,revoked_at)
     VALUES($1,$2,now(),now() + interval '1 hour',now())`,
    [revoked, userId],
  );
  expect(await access(revoked, userId, orgA)).toBeNull();
  const expired = randomUUID();
  await owner.query(
    `INSERT INTO ochuko.identity_sessions(id,user_id,created_at,expires_at)
     VALUES($1,$2,now() - interval '2 hours',now() - interval '1 hour')`,
    [expired, userId],
  );
  expect(await access(expired, userId, orgA)).toBeNull();
  await owner.query(
    "UPDATE ochuko.app_users SET status='suspended' WHERE id=$1",
    [userId],
  );
  expect(await access(sessionId, userId, orgA)).toBeNull();
  await owner.query("UPDATE ochuko.app_users SET status='active' WHERE id=$1", [
    userId,
  ]);
  await owner.query(
    'DELETE FROM ochuko.identity_sessions WHERE id=ANY($1::uuid[])',
    [[revoked, expired]],
  );
});

it('keeps identity and membership tables inaccessible to the runtime role', async () => {
  for (const table of [
    'ochuko.organization_memberships',
    'ochuko.membership_roles',
    'ochuko.role_permissions',
    'ochuko.permissions',
  ])
    await expect(
      database.transaction((client) => client.query(`SELECT * FROM ${table}`)),
    ).rejects.toBeDefined();
});
