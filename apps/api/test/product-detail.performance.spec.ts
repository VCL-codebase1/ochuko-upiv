import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from '../src/database/schema';
import { getProduct } from '../src/modules/products/product-detail';

it('reads an approved current product by ID under RLS over 10000 products', async () => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || new URL(url).pathname !== '/ochuko_test')
    throw new Error('Product detail performance requires ochuko_test');
  const client = new Client({
    connectionString: url,
    statement_timeout: 10000,
  });
  await client.connect();
  try {
    await client.query('BEGIN');
    const org = randomUUID(),
      category = randomUUID();
    await client.query(
      "INSERT INTO ochuko.organizations(id,legal_name,organization_type,country_code,email,address) VALUES ($1,'PRODUCT DETAIL PERF TEST','manufacturer','NG',$2,'{}')",
      [org, org + '@example.invalid'],
    );
    await client.query(
      'INSERT INTO ochuko.product_categories(id,code,name) VALUES ($1,$2,\'{"en":"DETAIL PERF TEST"}\')',
      [category, category],
    );
    await client.query(
      `WITH inserted AS (INSERT INTO ochuko.products(owner_organization_id,manufacturer_organization_id,category_id,country_of_origin,status)
   SELECT $1,$1,$2,'NG','approved' FROM generate_series(1,10000) RETURNING id)
   INSERT INTO ochuko.product_versions(product_id,version_number,name,status,effective_from)
   SELECT id,1,'PRODUCT DETAIL PERFORMANCE FIXTURE','approved',now()-interval '1 day' FROM inserted`,
      [org, category],
    );
    const id = (
      await client.query(
        'SELECT id FROM ochuko.products WHERE owner_organization_id=$1 ORDER BY id OFFSET 5000 LIMIT 1',
        [org],
      )
    ).rows[0].id;
    await client.query('ANALYZE ochuko.products');
    await client.query('ANALYZE ochuko.product_versions');
    await client.query(
      'GRANT SELECT ON ochuko.products,ochuko.product_versions TO ochuko_app',
    );
    await client.query('SET LOCAL ROLE ochuko_app');
    await client.query(
      "SELECT set_config('app.current_organization_id',$1,true)",
      [org],
    );
    const start = performance.now();
    const result = await getProduct(drizzle(client, { schema }), id);
    expect(performance.now() - start).toBeLessThan(500);
    expect(result?.id).toBe(id);
    expect(result?.name).toBe('PRODUCT DETAIL PERFORMANCE FIXTURE');
    const explained = await client.query(
      `EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON)
   SELECT p.id,p.owner_organization_id,p.category_id,p.manufacturer_organization_id,p.country_of_origin,p.status,p.current_version,p.evidence_level,p.gtin,p.created_at,p.updated_at,v.name,v.brand
   FROM ochuko.products p JOIN ochuko.product_versions v ON v.product_id=p.id AND v.version_number=p.current_version
   WHERE p.id=$1 AND v.status='approved' AND (v.effective_from IS NULL OR v.effective_from<=now()) AND (v.effective_until IS NULL OR v.effective_until>now()) LIMIT 1`,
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
