import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { AuthContextController } from './auth-context.controller';
import { AuthContextService } from './auth-context.service';
import { IdentitySessions } from './sessions';

@Module({
  imports: [DatabaseModule],
  controllers: [AuthContextController],
  providers: [IdentitySessions, AuthContextService],
  exports: [IdentitySessions],
})
export class IdentityModule {}
