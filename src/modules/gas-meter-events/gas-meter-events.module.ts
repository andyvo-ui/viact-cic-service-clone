import { Module } from '@nestjs/common';
import { GasMeterEventsService } from './gas-meter-events.service';
import { GasMeterEventsController } from './gas-meter-events.controller';
import { TransformerService } from '../../common/services/transformer.service';
import { ClickHouseDateTimeService } from '../../common/services/clickhouse-datetime.service';

@Module({
  imports: [],
  controllers: [GasMeterEventsController],
  providers: [
    GasMeterEventsService,
    TransformerService,
    ClickHouseDateTimeService,
  ],
  exports: [GasMeterEventsService],
})
export class GasMeterEventsModule {}
