import { Module } from '@nestjs/common';
import { DeviceController } from './device.controller';
import { DeviceService } from './device.service';
import { TransformerService } from '../../common/services/transformer.service';
import { CompanyModule } from '../company/company.module';
import { AiMonitoringModule } from '../ai-camera/ai-camera.module';
import { SmartGateModule } from '../smart-gate/smart-gate.module';

@Module({
  imports: [CompanyModule, AiMonitoringModule, SmartGateModule],
  controllers: [DeviceController],
  providers: [DeviceService, TransformerService],
})
export class DeviceModule {}
