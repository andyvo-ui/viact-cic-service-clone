import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD, APP_INTERCEPTOR, APP_FILTER } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from './database/database.module';
// import { UsersModule } from './modules/users/users.module';
// import { GasMeterEventsModule } from './modules/gas-meter-events/gas-meter-events.module';
import { SmartWatchesModule } from './modules/smart-watches/smart-watches.module';
import databaseConfig from './config/database.config';
import securityConfig from './config/security.config';
import rabbitmqConfig from './config/rabbitmq.config';
import clickhouseConfig from './config/clickhouse.config';
import cmpConfig from './config/cmp.config';
import umsConfig from './config/ums.config';
import { ThrottlerBehindProxyGuard } from './common/guards/throttler-behind-proxy.guard';
import { RateLimitInterceptor } from './common/interceptors/rate-limit.interceptor';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { RateLimitService } from './common/services/rate-limit.service';
import { MessageQueueModule } from './modules/message-queue/message-queue.module';
import { ClickHouseModule } from './modules/clickhouse/clickhouse.module';
import { AiMonitoringModule } from './modules/ai-camera/ai-camera.module';
import { SmartLocksModule } from './modules/smart-locks/smart-locks.module';
import { PermitModule } from './modules/permit/permit.module';
import { CommonModule } from './common/modules/common.module';
import { GasSensorsModule } from './modules/gas-sensors/gas-sensors.module';
import { AuthModule } from './modules/auth/auth.module';
import { DeviceModule } from './modules/device/device.module';
import { SmartGateModule } from './modules/smart-gate/smart-gate.module';
import { MCPModule } from './modules/mcp/mcp.module';
import { GeneralModule } from './modules/general/general.module';
import { SoftwareModule } from './modules/software/software.module';
import { DigitalizedTrackingSystemModule } from './modules/digitalized-tracking-system/digitalized-tracking-system.module';
import { AlertsModule } from './modules/alerts/alerts.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [
        databaseConfig,
        securityConfig,
        rabbitmqConfig,
        clickhouseConfig,
        cmpConfig,
        umsConfig,
      ],
      envFilePath: `.env.${process.env.NODE_ENV || 'development'}`,
    }),
    CommonModule.forRoot(),
    MessageQueueModule.forRoot(),
    ClickHouseModule.forRoot(),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        // TTL from config is in seconds, convert to milliseconds for ThrottlerModule
        const ttlSeconds =
          configService.get<number>('security.throttler.ttl') || 60;
        const ttlMilliseconds = ttlSeconds * 1000;
        const limit =
          configService.get<number>('security.throttler.limit') || 100;

        return {
          throttlers: [
            {
              ttl: ttlMilliseconds,
              limit,
            },
          ],
        };
      },
    }),
    AuthModule,
    DatabaseModule,
    MCPModule,
    // UsersModule, // Comment out example module
    // GasMeterEventsModule,
    SmartWatchesModule,
    AiMonitoringModule,
    SmartLocksModule,
    PermitModule,
    GasSensorsModule,
    SmartGateModule,
    SoftwareModule,
    DeviceModule,
    GeneralModule,
    DigitalizedTrackingSystemModule,
    AlertsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    RateLimitService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerBehindProxyGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: RateLimitInterceptor,
    },
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
  ],
})
export class AppModule {}
