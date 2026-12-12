import { Pool } from 'pg';
import { readConfig } from '../src/config/config';
import { Database } from '../src/database/database.module';

jest.mock('pg', () => ({ Pool: jest.fn() }));

function fixture() {
  const client = {
    query: jest.fn().mockResolvedValue({ rows: [] }),
    release: jest.fn(),
  };
  const pool = {
    connect: jest.fn().mockResolvedValue(client),
    end: jest.fn(),
    on: jest.fn(),
  };
  jest.mocked(Pool).mockImplementation(() => pool as unknown as Pool);
  const database = new Database(
    readConfig({ DATABASE_URL: 'postgres://fixture@localhost/unused' }),
  );
  return { database, client, pool };
}

it('rolls back and releases a Drizzle session when its callback fails', async () => {
  const { database, client } = fixture();
  await expect(
    database.drizzleTransaction(async () => {
      throw new Error('failure');
    }),
  ).rejects.toThrow('failure');
  expect(client.query.mock.calls.map((call) => call[0])).toEqual([
    'BEGIN',
    'ROLLBACK',
  ]);
  expect(client.release).toHaveBeenCalledWith(false);
});

it('discards a connection when rollback fails', async () => {
  const { database, client } = fixture();
  client.query
    .mockResolvedValueOnce({ rows: [] })
    .mockRejectedValueOnce(new Error('lost connection'));
  await expect(
    database.drizzleTransaction(async () => {
      throw new Error('failure');
    }),
  ).rejects.toThrow('failure');
  expect(client.release).toHaveBeenCalledWith(true);
});

it('rejects malformed tenant context before acquiring a pooled connection', async () => {
  const { database, pool } = fixture();
  await expect(
    database.tenantTransaction("tenant'; SELECT 1", async () => undefined),
  ).rejects.toThrow();
  expect(pool.connect).not.toHaveBeenCalled();
});

it('sets a valid tenant as a bound transaction-local parameter before running the callback', async () => {
  const { database, client } = fixture();
  const organization = '04e41547-94ae-4533-9d9f-766e136cc889';
  await expect(
    database.tenantTransaction(organization, async () => 'completed'),
  ).resolves.toBe('completed');
  expect(client.query).toHaveBeenNthCalledWith(1, 'BEGIN');
  expect(client.query).toHaveBeenNthCalledWith(
    2,
    expect.objectContaining({
      text: "select set_config('app.current_organization_id', $1, true)",
    }),
    [organization],
  );
  expect(client.query).toHaveBeenLastCalledWith('COMMIT');
  expect(client.release).toHaveBeenCalledWith(false);
});
