import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { SmartLocksService } from './services/smart-locks.service';
import { SmartLocksController } from './smart-locks.controller';
import { SmartLockDeviceInfo } from './entities/smart_lock_device_info.entity';
import { SmartLockAlarmEvent } from './entities/smart_lock_alarm_event.entity';
import { SmartLockEventLogs } from './entities/smart_lock_event_logs.entity';
import { SmartLockCardMapping } from './entities/smart_lock_card_mapping.entity';
import { TransformerService } from '../../common/services/transformer.service';
import { PaginationService } from '../../common/services/pagination.service';
import { CmpOAuthService } from '../../common/services/cmp-oauth.service';
import { MessageQueueModule } from '../message-queue/message-queue.module';

@Module({
  imports: [
    SequelizeModule.forFeature([
      SmartLockDeviceInfo,
      SmartLockAlarmEvent,
      SmartLockEventLogs,
      SmartLockCardMapping,
    ]),
    MessageQueueModule.forRoot(),
  ],
  controllers: [SmartLocksController],
  providers: [
    SmartLocksService,
    TransformerService,
    PaginationService,
    CmpOAuthService,
  ],
  exports: [SmartLocksService],
})
export class SmartLocksModule {}
