import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { Database } from '../src/database/database.module';
import { readConfig } from '../src/config/config';
import {
  createRefreshToken,
  digestRefreshToken,
} from '../src/modules/identity/credentials';
import { IdentitySessions } from '../src/modules/identity/sessions';

function url(name: string): string {
  const value = process.env[name];
  if (!value || new URL(value).pathname !== '/ochuko_test')
    throw new Error('Identity session tests require ochuko_test');
  return value;
}
const createdUsers: string[] = [];
let owner: Client;
let database: Database;
let sessions: IdentitySessions;
async function fixture(
  options: {
    sessionExpired?: boolean;
    tokenExpired?: boolean;
    userStatus?: string;
  } = {},
) {
  const userId = randomUUID();
  const sessionId = randomUUID();
  const refreshToken = createRefreshToken();
  await owner.query(
    "INSERT INTO ochuko.app_users(id,identity_provider,identity_subject,display_name,status) VALUES($1,'test',$2,'Identity Session Fixture',$3)",
    [userId, userId, options.userStatus ?? 'active'],
  );
  createdUsers.push(userId);
  await owner.query(
    'INSERT INTO ochuko.identity_sessions(id,user_id,created_at,expires_at) VALUES($1,$2,$3,$4)',
    [
      sessionId,
      userId,
      new Date(Date.now() - (options.sessionExpired ? 86_400_000 : 0)),
      new Date(Date.now() + (options.sessionExpired ? -60_000 : 86_400_000)),
    ],
  );
  await owner.query(
    'INSERT INTO ochuko.identity_refresh_tokens(session_id,token_digest,created_at,expires_at) VALUES($1,$2,$3,$4)',
    [
      sessionId,
      digestRefreshToken(refreshToken),
      new Date(Date.now() - (options.tokenExpired ? 86_400_000 : 0)),
      new Date(Date.now() + (options.tokenExpired ? -60_000 : 3_600_000)),
    ],
  );
  return { userId, sessionId, refreshToken };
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
  sessions = new IdentitySessions(database);
});
afterAll(async () => {
  if (owner) {
    await owner.query(
      'DELETE FROM ochuko.identity_sessions WHERE user_id=ANY($1::uuid[])',
      [createdUsers],
    );
    await owner.query('DELETE FROM ochuko.app_users WHERE id=ANY($1::uuid[])', [
      createdUsers,
    ]);
    await owner.end();
  }
  await database?.onModuleDestroy();
});

it('keeps session tables inaccessible to the runtime role while exposing only bounded functions', async () => {
  const flags = await owner.query(
    "SELECT relname,relrowsecurity,relforcerowsecurity FROM pg_class WHERE oid IN ('ochuko.identity_sessions'::regclass,'ochuko.identity_refresh_tokens'::regclass) ORDER BY relname",
  );
  expect(flags.rows).toEqual([
    {
      relname: 'identity_refresh_tokens',
      relrowsecurity: true,
      relforcerowsecurity: false,
    },
    {
      relname: 'identity_sessions',
      relrowsecurity: true,
      relforcerowsecurity: false,
    },
  ]);
  await expect(
    database.transaction((client) =>
      client.query('SELECT * FROM ochuko.identity_sessions'),
    ),
  ).rejects.toBeDefined();
  await expect(
    database.transaction((client) =>
      client.query('SELECT * FROM ochuko.identity_refresh_tokens'),
    ),
  ).rejects.toBeDefined();
});

it('checks active user and session, then revokes without granting direct table access', async () => {
  const f = await fixture();
  expect(await sessions.isActive(f.sessionId, f.userId)).toBe(true);
  expect(await sessions.isActive(f.sessionId, randomUUID())).toBe(false);
  expect(await sessions.revoke(f.sessionId, randomUUID())).toBe(false);
  expect(await sessions.revoke(f.sessionId, f.userId)).toBe(true);
  expect(await sessions.isActive(f.sessionId, f.userId)).toBe(false);
  expect(await sessions.revoke(f.sessionId, f.userId)).toBe(false);
});

it('rotates once, detects old-token reuse and revokes the entire session without rolling back', async () => {
  const f = await fixture();
  const first = await sessions.rotate(
    f.refreshToken,
    new Date(Date.now() + 3_600_000),
  );
  expect(first).toMatchObject({
    outcome: 'rotated',
    sessionId: f.sessionId,
    userId: f.userId,
  });
  if (first.outcome !== 'rotated') throw new Error('Expected rotation');
  expect(first.refreshToken).not.toBe(f.refreshToken);
  expect(await sessions.isActive(f.sessionId, f.userId)).toBe(true);
  expect(
    await sessions.rotate(f.refreshToken, new Date(Date.now() + 3_600_000)),
  ).toMatchObject({ outcome: 'reused' });
  expect(await sessions.isActive(f.sessionId, f.userId)).toBe(false);
  expect(
    await sessions.rotate(first.refreshToken, new Date(Date.now() + 3_600_000)),
  ).toEqual({ outcome: 'invalid' });
  const stored = await owner.query(
    'SELECT revoked_at FROM ochuko.identity_sessions WHERE id=$1',
    [f.sessionId],
  );
  expect(stored.rows[0].revoked_at).not.toBeNull();
});

it('serializes concurrent rotation; reuse invalidates the winning refresh token', async () => {
  const f = await fixture();
  const results = await Promise.all([
    sessions.rotate(f.refreshToken, new Date(Date.now() + 3_600_000)),
    sessions.rotate(f.refreshToken, new Date(Date.now() + 3_600_000)),
  ]);
  expect(results.map((r) => r.outcome).sort()).toEqual(['reused', 'rotated']);
  expect(await sessions.isActive(f.sessionId, f.userId)).toBe(false);
});

it('rejects expired, suspended, unknown and malformed tokens without rotation', async () => {
  const expired = await fixture({ tokenExpired: true });
  const expiredSession = await fixture({ sessionExpired: true });
  const suspended = await fixture({ userStatus: 'suspended' });
  expect(
    await sessions.rotate(
      expired.refreshToken,
      new Date(Date.now() + 3_600_000),
    ),
  ).toEqual({ outcome: 'invalid' });
  expect(
    await sessions.isActive(expiredSession.sessionId, expiredSession.userId),
  ).toBe(false);
  expect(
    await sessions.rotate(
      expiredSession.refreshToken,
      new Date(Date.now() + 3_600_000),
    ),
  ).toEqual({ outcome: 'invalid' });
  expect(
    await sessions.rotate(
      suspended.refreshToken,
      new Date(Date.now() + 3_600_000),
    ),
  ).toEqual({ outcome: 'invalid' });
  expect(await sessions.isActive(suspended.sessionId, suspended.userId)).toBe(
    false,
  );
  expect(
    await sessions.rotate(
      createRefreshToken(),
      new Date(Date.now() + 3_600_000),
    ),
  ).toEqual({ outcome: 'invalid' });
  expect(
    await sessions.rotate('not-a-token', new Date(Date.now() + 3_600_000)),
  ).toEqual({ outcome: 'invalid' });
});
