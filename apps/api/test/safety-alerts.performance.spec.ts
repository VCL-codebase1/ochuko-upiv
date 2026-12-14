import { randomUUID } from 'node:crypto';
import { Client } from 'pg';

it('keyset-pages 101 public rows below 100 ms over 10000 published alerts', async () => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || new URL(url).pathname !== '/ochuko_test')
    throw new Error('Safety performance fixtures require ochuko_test');
  const client = new Client({
    connectionString: url,
    statement_timeout: 10000,
  });
  await client.connect();
  try {
    await client.query('BEGIN');
    const authority = randomUUID();
    await client.query(
      "INSERT INTO ochuko.regulatory_agencies(id,code,name,status) VALUES ($1,$2,'PERFORMANCE TEST AGENCY','verified')",
      [authority, 'performance-' + authority],
    );
    await client.query(
      `INSERT INTO ochuko.safety_alerts(id,authority_id,title,message,severity,status,effective_at)
   SELECT ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,$1,'PERFORMANCE FIXTURE ONLY','Synthetic warning only','warning','published',now()-interval '1 day'
   FROM generate_series(1,10000) n`,
      [authority],
    );
    await client.query('ANALYZE ochuko.safety_alerts');
    await client.query('SET LOCAL ROLE ochuko_app');
    const result = await client.query(`EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON)
   SELECT * FROM ochuko.public_safety_alerts WHERE id>'00000000-0000-4000-8000-000000005000'::uuid ORDER BY id LIMIT 101`);
    const plan = result.rows[0]['QUERY PLAN'][0];
    console.log(JSON.stringify(plan));
    expect(plan['Execution Time']).toBeLessThan(100);
    expect(plan.Plan['Actual Rows']).toBe(101);
  } finally {
    await client.query('ROLLBACK');
    await client.end();
  }
}, 30000);
