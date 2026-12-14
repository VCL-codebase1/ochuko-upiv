import {
  BadRequestException,
  Controller,
  Get,
  Injectable,
  Module,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { asc, gt } from 'drizzle-orm';
import { z } from 'zod';
import { Database, DatabaseModule } from '../../database/database.module';
import { publicSafetyAlerts } from '../../database/safety-alerts.schema';

const cursorPayload = z.strictObject({ v: z.literal(1), after: z.uuid() });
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
      context.addIssue({ code: 'custom', message: 'Invalid cursor' });
      return z.NEVER;
    }
  });
const querySchema = z.strictObject({
  cursor: cursor.optional(),
  limit: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(100))
    .default(20),
});

@Injectable()
export class SafetyAlertsService {
  constructor(private readonly database: Database) {}

  async list(limit: number, after?: string) {
    const records = await this.database.drizzleTransaction((session) =>
      session
        .select()
        .from(publicSafetyAlerts)
        .where(after ? gt(publicSafetyAlerts.id, after) : undefined)
        .orderBy(asc(publicSafetyAlerts.id))
        .limit(limit + 1),
    );
    const visible = records.slice(0, limit);
    const hasMore = records.length > limit;
    const last = visible.at(-1);
    return {
      items: visible.map((record) => ({
        id: record.id,
        type: 'safety_alert',
        status: 'published',
        createdAt: record.createdAt.toISOString(),
        details: {
          authorityId: record.authorityId,
          title: record.title,
          message: record.message,
          severity: record.severity,
          effectiveAt: record.effectiveAt.toISOString(),
          expiresAt: record.expiresAt?.toISOString() ?? null,
        },
      })),
      page: {
        limit,
        hasMore,
        nextCursor:
          hasMore && last
            ? Buffer.from(JSON.stringify({ v: 1, after: last.id })).toString(
                'base64url',
              )
            : undefined,
      },
    };
  }
}

@Controller('v1/public/safety-alerts')
@UseGuards(ThrottlerGuard)
export class SafetyAlertsController {
  constructor(private readonly service: SafetyAlertsService) {}

  @Get()
  list(@Query() query: unknown) {
    const parsed = querySchema.safeParse(query);
    if (!parsed.success) throw new BadRequestException();
    return this.service.list(parsed.data.limit, parsed.data.cursor);
  }
}

@Module({
  imports: [DatabaseModule],
  controllers: [SafetyAlertsController],
  providers: [SafetyAlertsService],
})
export class SafetyAlertsModule {}
