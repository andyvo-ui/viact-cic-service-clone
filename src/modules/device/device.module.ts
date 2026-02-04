import { Module } from '@nestjs/common';
import { DeviceController } from './controllers/device.controller';
import { DeviceService } from './services/device.service';
import { TransformerService } from '../../common/services/transformer.service';
import { CompanyModule } from '../company/company.module';
import { AiMonitoringModule } from '../ai-camera/ai-camera.module';
import { SmartGateModule } from '../smart-gate/smart-gate.module';
import { SmartLocksModule } from '../smart-locks/smart-locks.module';
import { SmartWatchesModule } from '../smart-watches/smart-watches.module';
import { GasSensorsModule } from '../gas-sensors/gas-sensors.module';
import { ScaffoldModule } from '../scaffold/scaffold.module';
import { MewpModule } from '../mewp/mewp.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    AuthModule,
    CompanyModule,
    AiMonitoringModule,
    SmartGateModule,
    SmartLocksModule,
    SmartWatchesModule,
    GasSensorsModule,
    ScaffoldModule,
    MewpModule,
  ],
  controllers: [DeviceController],
  providers: [DeviceService, TransformerService],
})
export class DeviceModule {}
