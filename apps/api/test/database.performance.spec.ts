import { randomUUID } from 'node:crypto';
import { Client } from 'pg';

it('uses the tenant/product index within the provisional query budget on 10000 products', async () => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || new URL(url).pathname !== '/ochuko_test') {
    throw new Error(
      'Performance fixtures require TEST_DATABASE_URL targeting ochuko_test',
    );
  }
  const client = new Client({
    connectionString: url,
    statement_timeout: 10000,
  });
  await client.connect();
  try {
    await client.query('BEGIN');
    const organization = randomUUID();
    const category = randomUUID();
    await client.query(
      `INSERT INTO ochuko.organizations
      (id,legal_name,organization_type,country_code,email,address)
      VALUES ($1,'Performance fixture','manufacturer','NG','perf@example.invalid','{}')`,
      [organization],
    );
    await client.query(
      "INSERT INTO ochuko.product_categories(id,code,name) VALUES ($1,$2,'{}')",
      [category, category],
    );
    await client.query(
      `INSERT INTO ochuko.products
      (owner_organization_id,manufacturer_organization_id,category_id,country_of_origin)
      SELECT $1,$1,$2,'NG' FROM generate_series(1,10000)`,
      [organization, category],
    );
    await client.query('ANALYZE ochuko.products');
    await client.query('GRANT SELECT ON ochuko.products TO ochuko_app');
    await client.query('SET LOCAL ROLE ochuko_app');
    await client.query(
      "SELECT set_config('app.current_organization_id',$1,true)",
      [organization],
    );
    const target = await client.query('SELECT id FROM ochuko.products LIMIT 1');
    const result = await client.query(
      `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
      SELECT id FROM ochuko.products WHERE id=$1 AND owner_organization_id=$2`,
      [target.rows[0].id, organization],
    );
    const plan = result.rows[0]['QUERY PLAN'][0];
    console.log(JSON.stringify(plan));
    expect(JSON.stringify(plan.Plan)).toContain('Index');
    expect(plan['Execution Time']).toBeLessThan(100);
    expect(plan.Plan['Actual Rows']).toBe(1);
  } finally {
    await client.query('ROLLBACK');
    await client.end();
  }
}, 30000);
