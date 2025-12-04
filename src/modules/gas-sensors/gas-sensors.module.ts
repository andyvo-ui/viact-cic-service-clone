import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { GasSensorsService } from './services/gas-sensors.service';
import { GasSensorsController } from './gas-sensors.controller';
import { GasSensor } from './entities/gas-sensor.entity';
import { ObjectMapping } from '../../database/models/object-mapping.model';
import { TransformerService } from '../../common/services/transformer.service';
import { PaginationService } from '../../common/services/pagination.service';
import { ClickHouseDateTimeService } from '../../common/services/clickhouse-datetime.service';
import { CmpOAuthService } from '../../common/services/cmp-oauth.service';

@Module({
  imports: [SequelizeModule.forFeature([GasSensor, ObjectMapping])],
  controllers: [GasSensorsController],
  providers: [
    GasSensorsService,
    TransformerService,
    PaginationService,
    ClickHouseDateTimeService,
    CmpOAuthService,
  ],
  exports: [GasSensorsService],
})
export class GasSensorsModule {}
