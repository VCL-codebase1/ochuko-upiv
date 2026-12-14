import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from '../src/database/schema';
import { listProducts } from '../src/modules/products/product-list';

it('pages current product versions and exact filters under RLS over 10000 products', async () => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || new URL(url).pathname !== '/ochuko_test')
    throw new Error('Product list performance requires ochuko_test');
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
      "INSERT INTO ochuko.organizations(id,legal_name,organization_type,country_code,email,address) VALUES ($1,'PRODUCT PERF TEST','manufacturer','NG',$2,'{}')",
      [org, org + '@example.invalid'],
    );
    await client.query(
      'INSERT INTO ochuko.product_categories(id,code,name) VALUES ($1,$2,\'{"en":"PERF TEST"}\')',
      [category, category],
    );
    await client.query(
      `WITH inserted AS (
   INSERT INTO ochuko.products(owner_organization_id,manufacturer_organization_id,category_id,country_of_origin,status,gtin)
   SELECT $1,$1,$2,'NG',CASE WHEN n%2=0 THEN 'approved' ELSE 'draft' END,
    CASE WHEN n%10=0 THEN '00001234567890' ELSE lpad(n::text,14,'0') END
   FROM generate_series(1,10000) n RETURNING id)
   INSERT INTO ochuko.product_versions(product_id,version_number,name,brand) SELECT id,1,'PRODUCT PERFORMANCE FIXTURE','TEST BRAND' FROM inserted`,
      [org, category],
    );
    const boundary = (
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
    const cursor = Buffer.from(
      JSON.stringify({ v: 1, resource: 'products', after: boundary }),
    ).toString('base64url');
    const started = performance.now();
    const page = await listProducts(drizzle(client, { schema }), {
      limit: '200',
      cursor,
    });
    expect(performance.now() - started).toBeLessThan(500);
    expect(page.items).toHaveLength(200);
    expect(page.page.hasMore).toBe(true);
    for (const filtered of [false, true]) {
      const result = await client.query(
        `EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON)
    SELECT p.id,p.owner_organization_id,p.category_id,p.manufacturer_organization_id,p.country_of_origin,p.status,p.current_version,p.evidence_level,p.gtin,p.created_at,p.updated_at,v.name,v.brand
    FROM ochuko.products p LEFT JOIN ochuko.product_versions v ON v.product_id=p.id AND v.version_number=p.current_version
    WHERE p.id>$1::uuid ${filtered ? "AND p.status='approved' AND p.gtin='00001234567890'" : ''} ORDER BY p.id LIMIT 201`,
        [boundary],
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
