import { Controller, Get, Headers, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AuthContextService } from './auth-context.service';

@Controller('v1/auth')
@UseGuards(ThrottlerGuard)
export class AuthContextController {
  constructor(private readonly service: AuthContextService) {}

  @Get('context')
  context(@Headers('authorization') authorization?: string) {
    return this.service.getContext(authorization);
  }
}
