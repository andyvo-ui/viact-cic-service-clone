import { Module } from '@nestjs/common';
import { AiMonitoringPullService } from './services/ai-camera-pull.service';
import { AiMonitoringPushService } from './services/ai-camera-push.service';
import { PaginationService } from '../../common/services/pagination.service';
import { Monitor } from './entities/monitor.entity';
import { SequelizeModule } from '@nestjs/sequelize';
import Detection from './entities/detection.entity';
import { MessageQueueModule } from '../message-queue/message-queue.module';
import { MCPModule } from '../mcp/mcp.module';
import { AiCameraAlertMapper } from './mappers/ai-camera-alert.mapper';
import { Company } from '../company/models/company';
import { AiCameraDeviceMapper } from './mappers/ai-camera-device.mapper';
import { CompanyModule } from '../company/company.module';

// 17 Safety monitoring system using Artificial Intelligence
@Module({
  imports: [
    SequelizeModule.forFeature([Monitor, Detection, Company]),
    MessageQueueModule,
    MCPModule,
    CompanyModule,
  ],
  providers: [
    AiMonitoringPullService,
    AiMonitoringPushService,
    PaginationService,
    AiCameraAlertMapper,
    AiCameraDeviceMapper,
  ],
  exports: [AiMonitoringPullService],
})
export class AiMonitoringModule {}
