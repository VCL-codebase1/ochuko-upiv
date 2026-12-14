import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { ConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { VerificationModule } from './modules/verification/verification.module';
import { EducationModule } from './modules/education/education.module';
import { PrivacyModule } from './modules/privacy/privacy.module';
import { SafetyAlertsModule } from './modules/safety-alerts/safety-alerts.module';

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 30 }]),
    VerificationModule,
    EducationModule,
    PrivacyModule,
    SafetyAlertsModule,
  ],
})
export class AppModule {}
