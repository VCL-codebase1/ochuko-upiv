import {
  BadRequestException,
  ConflictException,
  Injectable,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { Database } from '../../database/database.module';

const maxImageBytes = 5 * 1024 * 1024;
const bodySchema = z.strictObject({
  documentId: z.uuid(),
  imageBase64: z.base64().max(7_000_000).optional(),
  locale: z.enum(['en', 'pcm', 'yo', 'ha', 'ig']).default('en'),
});
const keySchema = z.string().min(16).max(128);

@Injectable()
export class ImageVerificationService {
  constructor(private readonly database: Database) {}

  async verify(idempotencyKey: unknown, body: unknown): Promise<never> {
    const key = keySchema.safeParse(idempotencyKey);
    const parsed = bodySchema.safeParse(body);
    if (!key.success || !parsed.success) throw new BadRequestException();
    if (parsed.data.imageBase64) {
      const bytes = Buffer.from(parsed.data.imageBase64, 'base64');
      if (bytes.byteLength > maxImageBytes)
        throw new PayloadTooLargeException();
    }

    const digest = createHash('sha256')
      .update(JSON.stringify(parsed.data))
      .digest();
    try {
      await this.database.transaction((client) =>
        client.query('SELECT ochuko.verify_image_request($1,$2,$3,$4)', [
          key.data,
          digest,
          parsed.data.documentId,
          parsed.data.locale,
        ]),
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
    // QR decoding and authoritative verification sources are not approved yet.
    throw new ServiceUnavailableException();
  }
}
