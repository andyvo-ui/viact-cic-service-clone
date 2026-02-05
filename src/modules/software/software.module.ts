import { Module } from '@nestjs/common';
import { SoftwareController } from './software.controller';
import { SoftwareService } from './software.service';
import { DigitalizedTrackingSystemModule } from '../digitalized-tracking-system/digitalized-tracking-system.module';
import { PermitModule } from '../permit/permit.module';
import { TransformerService } from '../../common/services/transformer.service';
import { AuthModule } from '../auth/auth.module';

/**
 * Software Module
 * Provides unified Pull API for all software-based systems
 * Routes requests to appropriate software modules based on category4S
 */
@Module({
  imports: [AuthModule, DigitalizedTrackingSystemModule, PermitModule],
  controllers: [SoftwareController],
  providers: [SoftwareService, TransformerService],
  exports: [SoftwareService],
})
export class SoftwareModule {}
