import {
  BadRequestException,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { Database, DatabaseModule } from '../../database/database.module';
import { publishedPrivacyNotices } from '../../database/privacy.schema';

const querySchema = z.strictObject({
  locale: z.enum(['en', 'pcm', 'yo', 'ha', 'ig']).default('en'),
});

@Injectable()
export class PrivacyService {
  constructor(private readonly database: Database) {}

  async current(locale: string) {
    const [record] = await this.database.drizzleTransaction((session) =>
      session
        .select()
        .from(publishedPrivacyNotices)
        .where(eq(publishedPrivacyNotices.locale, locale))
        .limit(1),
    );
    if (!record) throw new NotFoundException();
    return {
      id: record.id,
      type: 'privacy_notice',
      status: 'published',
      reference: 'consumer_privacy_notice',
      updatedAt: record.publishedAt.toISOString(),
      details: {
        locale: record.locale,
        version: record.version,
        title: record.title,
        body: record.body,
      },
    };
  }
}

@Controller('v1/public/privacy-notice')
@UseGuards(ThrottlerGuard)
export class PrivacyController {
  constructor(private readonly service: PrivacyService) {}

  @Get()
  current(@Query() query: unknown) {
    const parsed = querySchema.safeParse(query);
    if (!parsed.success) throw new BadRequestException();
    return this.service.current(parsed.data.locale);
  }
}

@Module({
  imports: [DatabaseModule],
  controllers: [PrivacyController],
  providers: [PrivacyService],
})
export class PrivacyModule {}
