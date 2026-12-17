import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { PublicReportsService } from './public-reports.service';

@Controller('v1/public/reports')
@UseGuards(ThrottlerGuard)
export class PublicReportsController {
  constructor(private readonly service: PublicReportsService) {}

  @Post()
  @HttpCode(202)
  submit(
    @Headers('Idempotency-Key') idempotencyKey: string | undefined,
    @Body() body: unknown,
  ) {
    return this.service.submit(idempotencyKey, body);
  }
}
