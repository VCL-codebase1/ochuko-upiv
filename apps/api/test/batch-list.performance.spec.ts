import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from '../src/database/schema';
import { listBatches } from '../src/modules/batches/batch-list';

it('pages batches and combined filters under RLS over 10000 records', async () => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || new URL(url).pathname !== '/ochuko_test')
    throw new Error('Batch performance requires ochuko_test');
  const client = new Client({
    connectionString: url,
    statement_timeout: 10000,
  });
  await client.connect();
  try {
    await client.query('BEGIN');
    const org = randomUUID(),
      category = randomUUID(),
      product = randomUUID();
    await client.query(
      "INSERT INTO ochuko.organizations(id,legal_name,organization_type,country_code,email,address) VALUES ($1,'BATCH PERF TEST','manufacturer','NG',$2,'{}')",
      [org, org + '@example.invalid'],
    );
    await client.query(
      'INSERT INTO ochuko.product_categories(id,code,name) VALUES ($1,$2,\'{"en":"BATCH PERF TEST"}\')',
      [category, category],
    );
    await client.query(
      "INSERT INTO ochuko.products(id,owner_organization_id,manufacturer_organization_id,category_id,country_of_origin) VALUES ($1,$2,$2,$3,'NG')",
      [product, org, category],
    );
    await client.query(
      `INSERT INTO ochuko.production_batches(owner_organization_id,product_id,batch_number,status,planned_quantity)
   SELECT $1,$2,'PERF-BATCH-'||n,CASE WHEN n%2=0 THEN 'released' ELSE 'draft' END,100 FROM generate_series(1,10000)n`,
      [org, product],
    );
    const boundary = (
      await client.query(
        'SELECT id FROM ochuko.production_batches WHERE owner_organization_id=$1 ORDER BY id OFFSET 5000 LIMIT 1',
        [org],
      )
    ).rows[0].id;
    await client.query('ANALYZE ochuko.production_batches');
    await client.query(
      'GRANT SELECT ON ochuko.production_batches TO ochuko_app',
    );
    await client.query('SET LOCAL ROLE ochuko_app');
    await client.query(
      "SELECT set_config('app.current_organization_id',$1,true)",
      [org],
    );
    const cursor = Buffer.from(
      JSON.stringify({ v: 1, resource: 'batches', after: boundary }),
    ).toString('base64url');
    const started = performance.now();
    const page = await listBatches(drizzle(client, { schema }), {
      limit: '200',
      cursor,
    });
    expect(performance.now() - started).toBeLessThan(500);
    expect(page.items).toHaveLength(200);
    expect(page.page.hasMore).toBe(true);
    for (const filtered of [false, true]) {
      const result = await client.query(
        `EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON)
    SELECT id,product_id,batch_number,status,manufacture_date,expiry_date,planned_quantity,facility_id FROM ochuko.production_batches
    WHERE id>$1::uuid ${filtered ? "AND product_id=$2::uuid AND status='released'" : ''} ORDER BY id LIMIT 201`,
        filtered ? [boundary, product] : [boundary],
      );
      const plan = result.rows[0]['QUERY PLAN'][0];
      console.log(JSON.stringify({ filtered, ...plan }));
      expect(plan['Execution Time']).toBeLessThan(100);
      expect(plan.Plan['Actual Rows']).toBe(201);
    }
  } finally {
    await client.query('ROLLBACK');
    await client.end();
  }
}, 30000);
