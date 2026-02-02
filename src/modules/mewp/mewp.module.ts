import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { MessageQueueModule } from '../message-queue/message-queue.module';
import { MCPModule } from '../mcp/mcp.module';
import MewpDevice from './entities/mewp-device.entity';
import MewpAlert from './entities/mewp-alert.entity';
import { MewpPushService } from './services/mewp-push.service';
import { MewpPullService } from './services/mewp-pull.service';
import { MewpDeviceMapper } from './mappers/mewp-device.mapper';
import { MewpAlertMapper } from './mappers/mewp-alert.mapper';
import { PaginationService } from '../../common/services/pagination.service';
import { CompanyModule } from '../company/company.module';

@Module({
  imports: [
    SequelizeModule.forFeature([MewpDevice, MewpAlert]),
    MessageQueueModule,
    MCPModule,
    CompanyModule,
  ],
  providers: [
    MewpPushService,
    MewpPullService,
    MewpDeviceMapper,
    MewpAlertMapper,
    PaginationService,
  ],
  exports: [MewpPullService],
})
export class MewpModule {}
