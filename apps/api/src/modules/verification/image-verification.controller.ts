import { Body, Controller, Headers, Post, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ImageVerificationService } from './image-verification.service';

@Controller('v1/public/verify/image')
@UseGuards(ThrottlerGuard)
export class ImageVerificationController {
  constructor(private readonly service: ImageVerificationService) {}

  @Post()
  verify(
    @Headers('Idempotency-Key') idempotencyKey: string | undefined,
    @Body() body: unknown,
  ) {
    return this.service.verify(idempotencyKey, body);
  }
}
