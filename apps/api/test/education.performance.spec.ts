import { Client } from 'pg';

it('reads a bounded locale collection within the provisional 100 ms database budget over 10000 revisions', async () => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || new URL(url).pathname !== '/ochuko_test')
    throw new Error('Education performance fixtures require ochuko_test');
  const client = new Client({
    connectionString: url,
    statement_timeout: 10000,
  });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query(`INSERT INTO ochuko.consumer_education_revisions
      (topic,locale,version,status,title,body,published_at,approval_reference)
      SELECT topic,locale,version+100000,'published','PERFORMANCE FIXTURE ONLY','Synthetic content only',now()-interval '1 day','performance-fixture'
      FROM unnest(ARRAY['scan','interpret','report','limitations']) topic
      CROSS JOIN unnest(ARRAY['en','pcm','yo','ha','ig']) locale
      CROSS JOIN generate_series(1,500) version`);
    await client.query('ANALYZE ochuko.consumer_education_revisions');
    await client.query('SET LOCAL ROLE ochuko_app');
    const result = await client.query(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
      SELECT * FROM ochuko.published_consumer_education WHERE locale='en' ORDER BY topic`);
    const plan = result.rows[0]['QUERY PLAN'][0];
    console.log(JSON.stringify(plan));
    expect(plan['Execution Time']).toBeLessThan(100);
    expect(plan.Plan['Actual Rows']).toBe(4);
  } finally {
    await client.query('ROLLBACK');
    await client.end();
  }
}, 30000);
