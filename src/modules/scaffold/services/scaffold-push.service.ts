import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IRabbitMQRoutingKey } from '../../../config/rabbitmq.config';
import type { IMessageQueueService } from '../../../common/interfaces/message-queue.interface';
import { McpService } from '../../mcp/services/mcp.service';
import { CmpOAuthService } from '../../mcp/services/cmp-oauth.service';
import { ScaffoldMeasurementMapper } from '../mappers/scaffold-measurement.mapper';
import { ScaffoldDeviceMapper } from '../mappers/scaffold-device.mapper';
import ScaffoldDevice from '../entities/scaffold-device.entity';
import ScaffoldAlert from '../entities/scaffold-alert.entity';
import { McpPushService } from '../../../common/services/mcp-push.service';

@Injectable()
export class ScaffoldPushService
  extends McpPushService
  implements OnModuleInit
{
  private readonly logger = new Logger(ScaffoldPushService.name);

  constructor(
    @Inject('IMessageQueueService')
    readonly messageQueueService: IMessageQueueService,
    readonly configService: ConfigService,
    private readonly mcpService: McpService,
    private readonly cmpOAuthService: CmpOAuthService,
    private readonly measurementMapper: ScaffoldMeasurementMapper,
    private readonly deviceMapper: ScaffoldDeviceMapper,
  ) {
    super(configService, messageQueueService);
  }

  async onModuleInit(): Promise<void> {
    const routingKeys = this.configService.get<IRabbitMQRoutingKey>(
      'rabbitmq.routingKey.scaffold',
    ) as IRabbitMQRoutingKey;
    await this.initQueue(routingKeys);
  }

  override async handleAlertCreate(_message: {
    content: Buffer;
  }): Promise<void> {
    throw new Error('Not implemented for scaffold module - no alerts');
  }

  override async handleAlertUpdate(_message: {
    content: Buffer;
  }): Promise<void> {
    throw new Error('Not implemented for scaffold module - no alerts');
  }

  override async handleDeviceCreate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as ScaffoldDevice[];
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
      const content = JSON.parse(
        message.content.toString(),
      ) as ScaffoldDevice[];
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
      const content = JSON.parse(
        message.content.toString(),
      ) as ScaffoldDevice[];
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

  override async handleSoftwareCreate(_message: {
    content: Buffer;
  }): Promise<void> {
    throw new Error('Not implemented for scaffold module');
  }

  override async handleSoftwareUpdate(_message: {
    content: Buffer;
  }): Promise<void> {
    throw new Error('Not implemented for scaffold module');
  }

  override async handleSoftwareDelete(_message: {
    content: Buffer;
  }): Promise<void> {
    throw new Error('Not implemented for scaffold module');
  }

  override async handleMeasurementCreate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const alerts = this.parseMeasurementMessage(message);
      if (!alerts.length) return;

      const measurements =
        await this.measurementMapper.toCmpMeasurements(alerts);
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
        `Error handleMeasurementCreate: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  private parseMeasurementMessage(message: {
    content: Buffer;
  }): ScaffoldAlert[] {
    const messageContent = JSON.parse(message.content.toString()) as
      | ScaffoldAlert
      | ScaffoldAlert[];
    return Array.isArray(messageContent) ? messageContent : [messageContent];
  }
}
