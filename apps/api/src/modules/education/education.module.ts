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
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { Database, DatabaseModule } from '../../database/database.module';
import { publishedConsumerEducation } from '../../database/education.schema';

const querySchema = z.strictObject({
  locale: z.enum(['en', 'pcm', 'yo', 'ha', 'ig']).default('en'),
});

@Injectable()
export class EducationService {
  constructor(private readonly database: Database) {}

  async list(locale: string) {
    const records = await this.database.drizzleTransaction((session) =>
      session
        .select()
        .from(publishedConsumerEducation)
        .where(eq(publishedConsumerEducation.locale, locale))
        .orderBy(publishedConsumerEducation.topic),
    );
    return {
      items: records.map((record) => ({
        id: record.id,
        type: 'consumer_education',
        status: 'published',
        reference: record.topic,
        updatedAt: record.publishedAt.toISOString(),
        details: {
          locale: record.locale,
          topic: record.topic,
          version: record.version,
          title: record.title,
          body: record.body,
        },
      })),
      // Four supported education topics give a bounded, complete collection.
      page: { limit: 4, hasMore: false, total: records.length },
    };
  }
}

@Controller('v1/public/education')
@UseGuards(ThrottlerGuard)
export class EducationController {
  constructor(private readonly service: EducationService) {}

  @Get()
  list(@Query() query: unknown) {
    const parsed = querySchema.safeParse(query);
    if (!parsed.success) throw new BadRequestException();
    return this.service.list(parsed.data.locale);
  }
}

@Module({
  imports: [DatabaseModule],
  controllers: [EducationController],
  providers: [EducationService],
})
export class EducationModule {}
