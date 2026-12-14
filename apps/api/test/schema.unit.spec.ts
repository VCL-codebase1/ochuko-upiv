import { getTableName } from 'drizzle-orm';
import { getTableConfig } from 'drizzle-orm/pg-core';
import {
  organizations,
  productCategories,
  products,
} from '../src/database/schema';

it('maps organization and category foreign keys to the correct schema tables', () => {
  const keys = getTableConfig(products).foreignKeys.map((key) =>
    key.reference(),
  );
  expect(
    keys.map((key) => ({
      column: key.columns[0]?.name,
      table: getTableName(key.foreignTable),
      target: key.foreignColumns[0]?.name,
    })),
  ).toEqual([
    { column: 'owner_organization_id', table: 'organizations', target: 'id' },
    {
      column: 'manufacturer_organization_id',
      table: 'organizations',
      target: 'id',
    },
    {
      column: 'brand_owner_organization_id',
      table: 'organizations',
      target: 'id',
    },
    {
      column: 'importer_organization_id',
      table: 'organizations',
      target: 'id',
    },
    { column: 'category_id', table: 'product_categories', target: 'id' },
    { column: 'subcategory_id', table: 'product_categories', target: 'id' },
  ]);
  for (const key of keys)
    expect(getTableConfig(key.foreignTable).schema).toBe('ochuko');
  expect(
    getTableConfig(organizations)
      .columns.find((column) => column.name === 'email')
      ?.getSQLType(),
  ).toBe('citext');
  const parent = getTableConfig(productCategories).foreignKeys[0]?.reference();
  expect(parent?.foreignTable).toBe(productCategories);
  expect(parent?.columns[0]?.name).toBe('parent_id');
});
