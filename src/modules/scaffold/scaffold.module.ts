import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { MessageQueueModule } from '../message-queue/message-queue.module';
import { MCPModule } from '../mcp/mcp.module';
import ScaffoldDevice from './entities/scaffold-device.entity';
import ScaffoldAlert from './entities/scaffold-alert.entity';
import { ScaffoldPushService } from './services/scaffold-push.service';
import { ScaffoldPullService } from './services/scaffold-pull.service';
import { ScaffoldMeasurementMapper } from './mappers/scaffold-measurement.mapper';
import { ScaffoldDeviceMapper } from './mappers/scaffold-device.mapper';
import { PaginationService } from '../../common/services/pagination.service';
import { CompanyModule } from '../company/company.module';

@Module({
  imports: [
    SequelizeModule.forFeature([ScaffoldDevice, ScaffoldAlert]),
    MessageQueueModule,
    MCPModule,
    CompanyModule,
  ],
  providers: [
    ScaffoldPushService,
    ScaffoldPullService,
    ScaffoldMeasurementMapper,
    ScaffoldDeviceMapper,
    PaginationService,
  ],
  exports: [ScaffoldPullService],
})
export class ScaffoldModule {}
