import { and, asc, eq, gt, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { DatabaseSession } from '../../database/database.module';
import { products, productVersions } from '../../database/schema';

const cursorPayload = z.strictObject({
  v: z.literal(1),
  resource: z.literal('products'),
  after: z.uuid(),
});
const cursor = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[A-Za-z0-9_-]+$/)
  .transform((value, context) => {
    try {
      const bytes = Buffer.from(value, 'base64url');
      if (bytes.toString('base64url') !== value) throw new Error();
      return cursorPayload.parse(JSON.parse(bytes.toString('utf8'))).after;
    } catch {
      context.addIssue({ code: 'custom', message: 'Invalid product cursor' });
      return z.NEVER;
    }
  });

export const productListQuery = z.strictObject({
  cursor: cursor.optional(),
  limit: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(200))
    .default(20),
  // OpenAPI defines free-form strings: unknown status/GTIN values match no rows.
  status: z.string().optional(),
  gtin: z.string().optional(),
});

type ProductListRow = Pick<
  typeof products.$inferSelect,
  | 'id'
  | 'ownerOrganizationId'
  | 'categoryId'
  | 'manufacturerOrganizationId'
  | 'countryOfOrigin'
  | 'status'
  | 'currentVersion'
  | 'evidenceLevel'
  | 'gtin'
  | 'createdAt'
  | 'updatedAt'
> & { name: string | null; brand: string | null };

export function mapListedProduct(row: ProductListRow) {
  if (row.name === null)
    throw new Error('Current product version is unavailable');
  return {
    id: row.id,
    organizationId: row.ownerOrganizationId,
    name: row.name,
    ...(row.brand === null ? {} : { brand: row.brand }),
    ...(row.gtin === null ? {} : { gtin: row.gtin }),
    categoryId: row.categoryId,
    manufacturerOrganizationId: row.manufacturerOrganizationId,
    countryOfOrigin: row.countryOfOrigin,
    status: row.status,
    currentVersion: row.currentVersion,
    evidenceLevel: row.evidenceLevel,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapProductPage(rows: ProductListRow[], limit: number) {
  const visible = rows.slice(0, limit);
  const items = visible.map(mapListedProduct);
  const hasMore = rows.length > limit;
  const last = visible.at(-1);
  return {
    items,
    page: {
      limit,
      hasMore,
      ...(hasMore && last
        ? {
            nextCursor: Buffer.from(
              JSON.stringify({ v: 1, resource: 'products', after: last.id }),
            ).toString('base64url'),
          }
        : {}),
    },
  };
}

// Shared Product projection for internal product queries; no private version fields.
export const productReadFields = {
  id: products.id,
  ownerOrganizationId: products.ownerOrganizationId,
  name: productVersions.name,
  brand: productVersions.brand,
  gtin: products.gtin,
  categoryId: products.categoryId,
  manufacturerOrganizationId: products.manufacturerOrganizationId,
  countryOfOrigin: products.countryOfOrigin,
  status: products.status,
  currentVersion: products.currentVersion,
  evidenceLevel: products.evidenceLevel,
  createdAt: products.createdAt,
  updatedAt: products.updatedAt,
};

/**
 * INTERNAL PREPARATION ONLY. No controller/provider is mounted.
 * BE-1 must authenticate and authorize before supplying a tenant transaction.
 * This function receives a transaction session, never a client-supplied tenant ID.
 */
export async function listProducts(
  session: DatabaseSession,
  query: unknown = {},
) {
  const parsed = productListQuery.parse(query);
  const rows = await session
    .select(productReadFields)
    .from(products)
    .leftJoin(
      productVersions,
      and(
        eq(productVersions.productId, products.id),
        eq(productVersions.versionNumber, products.currentVersion),
      ),
    )
    .where(
      and(
        parsed.cursor === undefined
          ? undefined
          : gt(products.id, parsed.cursor),
        parsed.status === undefined
          ? undefined
          : sql`${products.status} = ${parsed.status}`,
        parsed.gtin === undefined ? undefined : eq(products.gtin, parsed.gtin),
      ),
    )
    .orderBy(asc(products.id))
    .limit(parsed.limit + 1);
  return mapProductPage(rows, parsed.limit);
}
