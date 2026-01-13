import { Module } from '@nestjs/common';
import { AiMonitoringController } from './controllers/ai-camera.controller';
import { AiMonitoringService } from './services/ai-camera.service';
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
  controllers: [AiMonitoringController],
  providers: [
    AiMonitoringService,
    AiMonitoringPushService,
    PaginationService,
    AiCameraAlertMapper,
    AiCameraDeviceMapper,
  ],
})
export class AiMonitoringModule {}
