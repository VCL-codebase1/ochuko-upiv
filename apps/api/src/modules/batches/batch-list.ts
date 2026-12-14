import { and, asc, eq, gt, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { DatabaseSession } from '../../database/database.module';
import { productionBatches } from '../../database/schema';

const cursorPayload = z.strictObject({
  v: z.literal(1),
  resource: z.literal('batches'),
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
      context.addIssue({ code: 'custom', message: 'Invalid batch cursor' });
      return z.NEVER;
    }
  });
export const batchListQuery = z.strictObject({
  productId: z.uuid().optional(),
  status: z.string().optional(),
  cursor: cursor.optional(),
  limit: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(200))
    .default(20),
});
type BatchListRow = Pick<
  typeof productionBatches.$inferSelect,
  | 'id'
  | 'productId'
  | 'batchNumber'
  | 'status'
  | 'manufactureDate'
  | 'expiryDate'
  | 'plannedQuantity'
  | 'facilityId'
>;
export function mapListedBatch(row: BatchListRow) {
  if (
    row.plannedQuantity < 0n ||
    row.plannedQuantity > BigInt(Number.MAX_SAFE_INTEGER)
  )
    throw new Error(
      'Batch quantity cannot be represented exactly by the JSON contract',
    );
  return {
    id: row.id,
    productId: row.productId,
    batchNumber: row.batchNumber,
    status: row.status,
    plannedQuantity: Number(row.plannedQuantity),
    ...(row.manufactureDate === null
      ? {}
      : { manufactureDate: row.manufactureDate }),
    ...(row.expiryDate === null ? {} : { expiryDate: row.expiryDate }),
    ...(row.facilityId === null ? {} : { facilityId: row.facilityId }),
  };
}
export function mapBatchPage(rows: BatchListRow[], limit: number) {
  const visible = rows.slice(0, limit),
    hasMore = rows.length > limit,
    last = visible.at(-1);
  return {
    items: visible.map(mapListedBatch),
    page: {
      limit,
      hasMore,
      ...(hasMore && last
        ? {
            nextCursor: Buffer.from(
              JSON.stringify({ v: 1, resource: 'batches', after: last.id }),
            ).toString('base64url'),
          }
        : {}),
    },
  };
}
/** Internal preparation only: caller supplies an authenticated/authorized tenant transaction. */
export async function listBatches(
  session: DatabaseSession,
  query: unknown = {},
) {
  const parsed = batchListQuery.parse(query);
  const rows = await session
    .select({
      id: productionBatches.id,
      productId: productionBatches.productId,
      batchNumber: productionBatches.batchNumber,
      status: productionBatches.status,
      manufactureDate: productionBatches.manufactureDate,
      expiryDate: productionBatches.expiryDate,
      plannedQuantity: productionBatches.plannedQuantity,
      facilityId: productionBatches.facilityId,
    })
    .from(productionBatches)
    .where(
      and(
        parsed.productId === undefined
          ? undefined
          : eq(productionBatches.productId, parsed.productId),
        parsed.status === undefined
          ? undefined
          : sql`${productionBatches.status} = ${parsed.status}`,
        parsed.cursor === undefined
          ? undefined
          : gt(productionBatches.id, parsed.cursor),
      ),
    )
    .orderBy(asc(productionBatches.id))
    .limit(parsed.limit + 1);
  return mapBatchPage(rows, parsed.limit);
}
