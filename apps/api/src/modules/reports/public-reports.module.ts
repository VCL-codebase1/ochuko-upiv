import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { PublicReportsController } from './public-reports.controller';
import { PublicReportsService } from './public-reports.service';

@Module({
  imports: [DatabaseModule],
  controllers: [PublicReportsController],
  providers: [PublicReportsService],
})
export class PublicReportsModule {}
