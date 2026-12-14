import { Client } from 'pg';

it('reads one current notice within 100 ms over 10000 synthetic revisions', async () => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || new URL(url).pathname !== '/ochuko_test')
    throw new Error('Privacy performance fixtures require ochuko_test');
  const client = new Client({
    connectionString: url,
    statement_timeout: 10000,
  });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query(`INSERT INTO ochuko.privacy_notice_revisions
      (locale,version,status,title,body,published_at,approval_reference)
      SELECT locale,version+100000,'published','PERFORMANCE FIXTURE ONLY','Synthetic privacy copy only',now()-interval '1 day','performance-fixture'
      FROM unnest(ARRAY['en','pcm','yo','ha','ig']) locale
      CROSS JOIN generate_series(1,2000) version`);
    await client.query('ANALYZE ochuko.privacy_notice_revisions');
    await client.query('SET LOCAL ROLE ochuko_app');
    const result = await client.query(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
      SELECT * FROM ochuko.published_privacy_notices WHERE locale='en' LIMIT 1`);
    const plan = result.rows[0]['QUERY PLAN'][0];
    console.log(JSON.stringify(plan));
    expect(plan['Execution Time']).toBeLessThan(100);
    expect(plan.Plan['Actual Rows']).toBe(1);
  } finally {
    await client.query('ROLLBACK');
    await client.end();
  }
}, 30000);
