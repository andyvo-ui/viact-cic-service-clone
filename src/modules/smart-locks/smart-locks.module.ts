import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { MessageQueueModule } from '../message-queue/message-queue.module';
import { MCPModule } from '../mcp/mcp.module';
import { SmartLockDeviceInfo } from './entities/smart_lock_device_info.entity';
import { SmartLockAlarmEvent } from './entities/smart_lock_alarm_event.entity';
import { SmartLockEventLogs } from './entities/smart_lock_event_logs.entity';
import { SmartLockCardMapping } from './entities/smart_lock_card_mapping.entity';
import { SmartLockPushService } from './services/smart-lock-push.service';
import { SmartLockPullService } from './services/smart-lock-pull.service';
import { SmartLockAlertMapper } from './mappers/smart-lock-alert.mapper';
import { SmartLockDeviceMapper } from './mappers/smart-lock-device.mapper';
import { SmartLockMeasurementMapper } from './mappers/smart-lock-measurement.mapper';
import { PaginationService } from '../../common/services/pagination.service';
import { CompanyModule } from '../company/company.module';

@Module({
  imports: [
    SequelizeModule.forFeature([
      SmartLockDeviceInfo,
      SmartLockAlarmEvent,
      SmartLockEventLogs,
      SmartLockCardMapping,
    ]),
    MessageQueueModule,
    MCPModule,
    CompanyModule,
  ],
  providers: [
    SmartLockPushService,
    SmartLockPullService,
    SmartLockAlertMapper,
    SmartLockDeviceMapper,
    SmartLockMeasurementMapper,
    PaginationService,
  ],
  exports: [SmartLockPullService],
})
export class SmartLocksModule {}
