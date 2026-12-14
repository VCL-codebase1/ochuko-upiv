import { Client } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from '../src/database/schema';
import { getOrganization } from '../src/modules/organizations/organization-profile';

it('point-reads the authorized profile under RLS over 10000 organizations with column-only grants', async () => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || new URL(url).pathname !== '/ochuko_test')
    throw new Error('Organization performance requires ochuko_test');
  const client = new Client({
    connectionString: url,
    statement_timeout: 10000,
  });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query(`INSERT INTO ochuko.organizations(legal_name,organization_type,country_code,email,address)
   SELECT 'ORG PROFILE PERF FIXTURE','manufacturer','NG','org-perf-'||n||'@example.invalid','{}' FROM generate_series(1,10000)n`);
    const id = (
      await client.query(
        "SELECT id FROM ochuko.organizations WHERE legal_name='ORG PROFILE PERF FIXTURE' ORDER BY id OFFSET 5000 LIMIT 1",
      )
    ).rows[0].id;
    await client.query('ANALYZE ochuko.organizations');
    await client.query(
      'GRANT SELECT (id,legal_name,display_name,organization_type,onboarding_status,registration_number,country_code,evidence_level,created_at,updated_at) ON ochuko.organizations TO ochuko_app',
    );
    await client.query('SET LOCAL ROLE ochuko_app');
    await client.query(
      "SELECT set_config('app.current_organization_id',$1,true)",
      [id],
    );
    const started = performance.now();
    const result = await getOrganization(drizzle(client, { schema }), id);
    expect(performance.now() - started).toBeLessThan(500);
    expect(result?.id).toBe(id);
    expect(result?.legalName).toBe('ORG PROFILE PERF FIXTURE');
    const explained = await client.query(
      `EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON)
   SELECT id,legal_name,display_name,organization_type,onboarding_status,registration_number,country_code,evidence_level,created_at,updated_at FROM ochuko.organizations WHERE id=$1 LIMIT 1`,
      [id],
    );
    const plan = explained.rows[0]['QUERY PLAN'][0];
    console.log(JSON.stringify(plan));
    expect(plan['Execution Time']).toBeLessThan(100);
    expect(plan.Plan['Actual Rows']).toBe(1);
  } finally {
    await client.query('ROLLBACK');
    await client.end();
  }
}, 30000);
