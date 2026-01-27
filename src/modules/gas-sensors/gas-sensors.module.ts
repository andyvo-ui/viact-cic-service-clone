import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { MessageQueueModule } from '../message-queue/message-queue.module';
import { MCPModule } from '../mcp/mcp.module';
import { CompanyModule } from '../company/company.module';
import { GasSensorsService } from './services/gas-sensors.service';
import { GasSensorsController } from './gas-sensors.controller';
import { GasSensorPushService } from './services/gas-sensor-push.service';
import { GasSensorPullService } from './services/gas-sensor-pull.service';
import { GasSensorDeviceMapper } from './mappers/gas-sensor-device.mapper';
import { GasSensorAlertMapper } from './mappers/gas-sensor-alert.mapper';
import { GasSensorMeasurementMapper } from './mappers/gas-sensor-measurement.mapper';
import { GasSensor } from './entities/gas-sensor.entity';
import { ObjectMapping } from '../../database/models/object-mapping.model';
import { TransformerService } from '../../common/services/transformer.service';
import { PaginationService } from '../../common/services/pagination.service';
import { ClickHouseDateTimeService } from '../../common/services/clickhouse-datetime.service';

@Module({
  imports: [
    SequelizeModule.forFeature([GasSensor, ObjectMapping]),
    MessageQueueModule,
    MCPModule,
    CompanyModule,
  ],
  controllers: [GasSensorsController],
  providers: [
    GasSensorsService,
    GasSensorPushService,
    GasSensorPullService,
    GasSensorDeviceMapper,
    GasSensorAlertMapper,
    GasSensorMeasurementMapper,
    TransformerService,
    PaginationService,
    ClickHouseDateTimeService,
  ],
  exports: [GasSensorsService, GasSensorPullService],
})
export class GasSensorsModule {}
