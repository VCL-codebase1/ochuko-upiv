import {
  BadRequestException,
  Controller,
  Get,
  Injectable,
  Module,
  Param,
  Query,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { z } from 'zod';
import { DatabaseModule } from '../../database/database.module';
import { ImageVerificationController } from './image-verification.controller';
import { ImageVerificationService } from './image-verification.service';

const querySchema = z.strictObject({
  locale: z.enum(['en', 'pcm', 'yo', 'ha', 'ig']).optional(),
});

@Injectable()
export class VerificationService {
  check(): never {
    // The signing envelope and authoritative verification sources are pending.
    throw new ServiceUnavailableException();
  }
}

@Controller('v1/public/verify')
@UseGuards(ThrottlerGuard)
export class VerificationController {
  constructor(private readonly service: VerificationService) {}

  @Get(':code')
  verify(@Param('code') code: string, @Query() query: unknown): never {
    if (!code.trim() || !querySchema.safeParse(query).success)
      throw new BadRequestException();
    return this.service.check();
  }
}

@Module({
  imports: [DatabaseModule],
  controllers: [VerificationController, ImageVerificationController],
  providers: [VerificationService, ImageVerificationService],
})
export class VerificationModule {}
