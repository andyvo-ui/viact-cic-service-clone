import { Module } from '@nestjs/common';
import { AiMonitoringController } from './ai-camera.controller';
import { AiMonitoringService } from './ai-camera.service';
import { PaginationService } from '../../common/services/pagination.service';
import { Monitor } from './entities/monitor.entity';
import { SequelizeModule } from '@nestjs/sequelize';
import Detection from './entities/detection.entity';
import { MessageQueueModule } from '../message-queue/message-queue.module';

// 17 Safety monitoring system using Artificial Intelligence
@Module({
  imports: [
    SequelizeModule.forFeature([Monitor, Detection]),
    MessageQueueModule,
  ],
  controllers: [AiMonitoringController],
  providers: [AiMonitoringService, PaginationService],
})
export class AiMonitoringModule {}
