import { Global, Module, DynamicModule } from '@nestjs/common';
import { ClickHouseService } from './clickhouse.service';

/**
 * ClickHouse Module
 * Provides ClickHouse database connection and service
 */
@Global()
@Module({})
export class ClickHouseModule {
  static forRoot(): DynamicModule {
    return {
      module: ClickHouseModule,
      imports: [],
      providers: [ClickHouseService],
      exports: [ClickHouseService],
    };
  }
}
