import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { Database } from '../../database/database.module';

const bodySchema = z
  .strictObject({
    code: z.string().min(1).max(256).optional(),
    productId: z.uuid().optional(),
    purchaseLocation: z.string().max(500).optional(),
    sellerName: z.string().max(200).optional(),
    sellerAddress: z.string().max(500).optional(),
    description: z.string().min(1).max(5000),
    contactEmail: z.email().optional(),
    contactPhone: z.string().max(50).optional(),
    locationPermissionGranted: z.boolean().optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    evidenceUploadIds: z.array(z.uuid()).max(20).optional(),
  })
  .refine(
    (body) =>
      body.latitude === undefined && body.longitude === undefined
        ? true
        : body.locationPermissionGranted === true,
    { message: 'Location requires explicit permission' },
  );

const keySchema = z.string().min(16).max(128);
const acknowledgementSchema = z.object({
  reportId: z.uuid(),
  caseReference: z.string().min(1),
  status: z.enum([
    'submitted',
    'under_review',
    'awaiting_evidence',
    'assigned',
    'investigation_in_progress',
    'resolved',
    'closed',
  ]),
  receivedAt: z.iso.datetime({ offset: true }),
  message: z.string(),
});

@Injectable()
export class PublicReportsService {
  constructor(private readonly database: Database) {}

  async submit(idempotencyKey: unknown, body: unknown) {
    const key = keySchema.safeParse(idempotencyKey);
    const parsed = bodySchema.safeParse(body);
    if (!key.success || !parsed.success) throw new BadRequestException();

    // Canonical JSON of the validated value: same request always hashes identically.
    const digest = createHash('sha256')
      .update(JSON.stringify(parsed.data))
      .digest();
    let result: unknown;
    try {
      result = await this.database.transaction((client) =>
        client
          .query<{ submit_public_report: unknown }>(
            'SELECT ochuko.submit_public_report($1,$2,$3) AS submit_public_report',
            [key.data, digest, JSON.stringify(parsed.data)],
          )
          .then((response) => response.rows[0]?.submit_public_report),
      );
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === '23P01'
      )
        throw new ConflictException();
      throw error;
    }
    const acknowledgement = acknowledgementSchema.safeParse(result);
    if (!acknowledgement.success) throw new Error('Invalid report acknowledgement');
    return acknowledgement.data;
  }
}
