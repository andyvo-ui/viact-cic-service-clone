import { Module, DynamicModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ClickHouseService } from './clickhouse.service';
import clickhouseConfig from '../../config/clickhouse.config';

/**
 * ClickHouse Module
 * Provides ClickHouse database connection and service
 */
@Module({})
export class ClickHouseModule {
  static forRoot(): DynamicModule {
    return {
      module: ClickHouseModule,
      imports: [
        ConfigModule.forRoot({
          load: [clickhouseConfig],
        }),
      ],
      providers: [ClickHouseService],
      exports: [ClickHouseService],
    };
  }
}
