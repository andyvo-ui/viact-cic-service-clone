import { Module } from '@nestjs/common';
import { SmartGatePushService } from './services/smart-gate-push.service';
import { PaginationService } from '../../common/services/pagination.service';
import { SequelizeModule } from '@nestjs/sequelize';
import { MessageQueueModule } from '../message-queue/message-queue.module';
import { MCPModule } from '../mcp/mcp.module';
import { SmartGateAlertMapper } from './mappers/smart-gate-alert.mapper';
import { Company } from '../company/models/company';
import { SmartGateDeviceMapper } from './mappers/smart-gate-device.mapper';
import { SmartGateDevice } from './entities/smart-gate-device.entity';
import { SmartGateEventLog } from './entities/smart-gate-event-log.entity';
import { CompanyModule } from '../company/company.module';
import { SmartGatePullService } from './services/smart-gate-pull.service';

@Module({
  imports: [
    SequelizeModule.forFeature([SmartGateDevice, SmartGateEventLog, Company]),
    MessageQueueModule,
    MCPModule,
    CompanyModule,
  ],
  providers: [
    SmartGatePullService,
    SmartGatePushService,
    PaginationService,
    SmartGateAlertMapper,
    SmartGateDeviceMapper,
  ],
  exports: [SmartGatePullService],
})
export class SmartGateModule {}
