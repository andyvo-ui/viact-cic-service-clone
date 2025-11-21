import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { SmartWatchesService } from './services/smart-watches.service';
import { SmartWatchesController } from './smart-watches.controller';
import { SmartWatch } from './entities/smart_watch.entity';
import { TransformerService } from '../../common/services/transformer.service';
import { PaginationService } from '../../common/services/pagination.service';
import { ClickHouseModule } from '../clickhouse/clickhouse.module';
import { ClickHouseDateTimeService } from '../../common/services/clickhouse-datetime.service';
import { CmpVendorApiService } from './services/cmp-vendor-api.service';
import { MessageQueueModule } from '../message-queue/message-queue.module';

@Module({
  imports: [
    SequelizeModule.forFeature([SmartWatch]),
    ClickHouseModule.forRoot(),
    MessageQueueModule.forRoot(),
  ],
  controllers: [SmartWatchesController],
  providers: [
    SmartWatchesService,
    TransformerService,
    PaginationService,
    ClickHouseDateTimeService,
    CmpVendorApiService,
  ],
  exports: [SmartWatchesService, CmpVendorApiService],
})
export class SmartWatchesModule {}
