import { Module } from '@nestjs/common';
import { GasMeterEventsService } from './gas-meter-events.service';
import { GasMeterEventsController } from './gas-meter-events.controller';
import { ClickHouseModule } from '../clickhouse/clickhouse.module';
import { TransformerService } from '../../common/services/transformer.service';
import { ClickHouseDateTimeService } from '../../common/services/clickhouse-datetime.service';

@Module({
  imports: [ClickHouseModule.forRoot()],
  controllers: [GasMeterEventsController],
  providers: [
    GasMeterEventsService,
    TransformerService,
    ClickHouseDateTimeService,
  ],
  exports: [GasMeterEventsService],
})
export class GasMeterEventsModule {}
