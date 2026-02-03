import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IRabbitMQRoutingKey } from '../../../config/rabbitmq.config';
import type { IMessageQueueService } from '../../../common/interfaces/message-queue.interface';
import { McpService } from '../../mcp/services/mcp.service';
import { CmpOAuthService } from '../../mcp/services/cmp-oauth.service';
import { SmartWatchAlertMapper } from '../mappers/smart-watch-alert.mapper';
import { SmartWatchDeviceMapper } from '../mappers/smart-watch-device.mapper';
import { SmartWatchMeasurementMapper } from '../mappers/smart-watch-measurement.mapper';
import {
  SmartWatchEvent,
  SmartWatchEventAlert,
} from '../entities/smart-watch-event.interface';
import { SmartWatch } from '../entities/smart_watch.entity';
import { McpPushService } from 'src/common/services/mcp-push.service';

@Injectable()
export class SmartWatchPushService
  extends McpPushService
  implements OnModuleInit
{
  private readonly logger = new Logger(SmartWatchPushService.name);

  constructor(
    @Inject('IMessageQueueService')
    readonly messageQueueService: IMessageQueueService,
    readonly configService: ConfigService,
    private readonly mcpService: McpService,
    private readonly cmpOAuthService: CmpOAuthService,
    private readonly alertMapper: SmartWatchAlertMapper,
    private readonly deviceMapper: SmartWatchDeviceMapper,
    private readonly measurementMapper: SmartWatchMeasurementMapper,
  ) {
    super(configService, messageQueueService);
  }

  async onModuleInit(): Promise<void> {
    const routingKeys = this.configService.get<IRabbitMQRoutingKey>(
      'rabbitmq.routingKey.smartWatch',
    ) as IRabbitMQRoutingKey;
    await this.initQueue(routingKeys);
  }

  override async handleAlertCreate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as SmartWatchEventAlert[];
      if (!content.length) return;

      await this.mcpService.pushAlerts(content, this.alertMapper);
      this.logger.log(
        `handleAlertCreate successfully: ${content
          .map((item) => item.id)
          .join(',')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handleAlertCreate: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
    }
  }

  override async handleAlertUpdate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as SmartWatchEventAlert[];
      if (!content.length) return;
      await this.mcpService.updateAlerts(content, this.alertMapper);
      this.logger.log(
        `handleAlertUpdate successfully: ${content
          .map((item) => item.id)
          .join(',')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handleAlertUpdate: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
    }
  }

  override async handleDeviceCreate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as SmartWatch[];
      if (!content.length) return;
      await this.mcpService.pushDevices(content, this.deviceMapper);
      this.logger.log(
        `handleDeviceCreate successfully: ${content
          .map((item) => item.id)
          .join(',')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handleDeviceCreate: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
    }
  }

  override async handleDeviceUpdate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as SmartWatch[];
      if (!content.length) return;
      await this.mcpService.updateDevices(content, this.deviceMapper);
      this.logger.log(
        `handleDeviceUpdate successfully: ${content
          .map((item) => item.id)
          .join(',')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handleDeviceUpdate: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
    }
  }

  override async handleDeviceDelete(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as SmartWatch[];
      if (!content.length) return;
      await this.mcpService.deleteDevices(content, this.deviceMapper);
      this.logger.log(
        `handleDeviceDelete successfully: ${content
          .map((item) => item.id)
          .join(',')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handleDeviceDelete: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
    }
  }

  override async handleMeasurementCreate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const events = this.parseMeasurementMessage(message);
      if (!events.length) return;

      const measurements =
        await this.measurementMapper.toCmpMeasurements(events);
      if (!measurements.length) return;

      await this.cmpOAuthService.callApi(
        '/api/v1/measurements',
        'POST',
        measurements,
      );

      this.logger.log(
        `handleMeasurementCreate successfully: ${measurements.length} device measurement group(s)`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handleMeasurementCreate: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
      throw error;
    }
  }

  private parseMeasurementMessage(message: {
    content: Buffer;
  }): SmartWatchEvent[] {
    const messageContent = JSON.parse(message.content.toString()) as
      | SmartWatchEvent
      | SmartWatchEvent[];

    return Array.isArray(messageContent) ? messageContent : [messageContent];
  }
}
