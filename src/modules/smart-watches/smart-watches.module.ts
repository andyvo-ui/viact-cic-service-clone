import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { SmartWatch } from './entities/smart_watch.entity';
import { PaginationService } from '../../common/services/pagination.service';
import { MCPModule } from '../mcp/mcp.module';
import { MessageQueueModule } from '../message-queue/message-queue.module';
import { SmartWatchPushService } from './services/smart-watch-push.service';
import { SmartWatchPullService } from './services/smart-watch-pull.service';
import { SmartWatchAlertMapper } from './mappers/smart-watch-alert.mapper';
import { SmartWatchDeviceMapper } from './mappers/smart-watch-device.mapper';
import { SmartWatchMeasurementMapper } from './mappers/smart-watch-measurement.mapper';
import { CompanyModule } from '../company/company.module';

@Module({
  imports: [
    SequelizeModule.forFeature([SmartWatch]),
    MessageQueueModule,
    MCPModule,
    CompanyModule,
  ],
  providers: [
    SmartWatchPushService,
    SmartWatchPullService,
    SmartWatchAlertMapper,
    SmartWatchDeviceMapper,
    SmartWatchMeasurementMapper,
    PaginationService,
  ],
  exports: [SmartWatchPullService],
})
export class SmartWatchesModule {}
