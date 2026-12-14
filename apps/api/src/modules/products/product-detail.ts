import { and, eq, gt, isNull, lte, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { DatabaseSession } from '../../database/database.module';
import { products, productVersions } from '../../database/schema';
import { mapListedProduct, productReadFields } from './product-list';

/** Internal preparation only. The caller must supply an authorized tenant transaction. */
export async function getProduct(session: DatabaseSession, productId: unknown) {
  const id = z.uuid().parse(productId);
  const [record] = await session
    .select(productReadFields)
    .from(products)
    .innerJoin(
      productVersions,
      and(
        eq(productVersions.productId, products.id),
        eq(productVersions.versionNumber, products.currentVersion),
      ),
    )
    .where(
      and(
        eq(products.id, id),
        eq(productVersions.status, 'approved'),
        or(
          isNull(productVersions.effectiveFrom),
          lte(productVersions.effectiveFrom, sql`now()`),
        ),
        or(
          isNull(productVersions.effectiveUntil),
          gt(productVersions.effectiveUntil, sql`now()`),
        ),
      ),
    )
    .limit(1);
  // No fallback to a different version and no distinction exposing a foreign tenant.
  return record ? mapListedProduct(record) : undefined;
}
