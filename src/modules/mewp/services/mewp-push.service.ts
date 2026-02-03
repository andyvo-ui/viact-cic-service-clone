import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IRabbitMQRoutingKey } from '../../../config/rabbitmq.config';
import type { IMessageQueueService } from '../../../common/interfaces/message-queue.interface';
import { McpService } from '../../mcp/services/mcp.service';
import { MewpDeviceMapper } from '../mappers/mewp-device.mapper';
import { MewpAlertMapper } from '../mappers/mewp-alert.mapper';
import MewpDevice from '../entities/mewp-device.entity';
import MewpAlert from '../entities/mewp-alert.entity';
import { McpPushService } from '../../../common/services/mcp-push.service';

@Injectable()
export class MewpPushService extends McpPushService implements OnModuleInit {
  private readonly logger = new Logger(MewpPushService.name);

  constructor(
    @Inject('IMessageQueueService')
    readonly messageQueueService: IMessageQueueService,
    readonly configService: ConfigService,
    private readonly mcpService: McpService,
    private readonly deviceMapper: MewpDeviceMapper,
    private readonly alertMapper: MewpAlertMapper,
  ) {
    super(configService, messageQueueService);
  }

  async onModuleInit(): Promise<void> {
    const routingKeys = this.configService.get<IRabbitMQRoutingKey>(
      'rabbitmq.routingKey.mewp',
    ) as IRabbitMQRoutingKey;
    await this.initQueue(routingKeys);
  }

  override async handleAlertCreate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as MewpAlert[];
      if (!content.length) return;
      this.logger.log(
        `Processing handleAlertCreate: ${content.length} alert(s) - IDs: ${content
          .map((item) => item.id)
          .join(', ')}`,
      );
      await this.mcpService.pushAlerts(content, this.alertMapper);
      this.logger.log(
        `handleAlertCreate successfully: ${content.length} alert(s) - IDs: ${content
          .map((item) => item.id)
          .join(', ')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handleAlertCreate: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  override async handleAlertUpdate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as MewpAlert[];
      if (!content.length) return;
      this.logger.log(
        `Processing handleAlertUpdate: ${content.length} alert(s) - IDs: ${content
          .map((item) => item.id)
          .join(', ')}`,
      );
      await this.mcpService.updateAlerts(content, this.alertMapper);
      this.logger.log(
        `handleAlertUpdate successfully: ${content.length} alert(s) - IDs: ${content
          .map((item) => item.id)
          .join(', ')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handleAlertUpdate: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  override async handleDeviceCreate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as MewpDevice[];
      if (!content.length) return;
      this.logger.log(
        `Processing handleDeviceCreate: ${content.length} device(s) - IDs: ${content
          .map((item) => item.id)
          .join(', ')}`,
      );
      await this.mcpService.pushDevices(content, this.deviceMapper);
      this.logger.log(
        `handleDeviceCreate successfully: ${content.length} device(s) - IDs: ${content
          .map((item) => item.id)
          .join(', ')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handleDeviceCreate: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  override async handleDeviceUpdate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as MewpDevice[];
      if (!content.length) return;
      this.logger.log(
        `Processing handleDeviceUpdate: ${content.length} device(s) - IDs: ${content
          .map((item) => item.id)
          .join(', ')}`,
      );
      await this.mcpService.updateDevices(content, this.deviceMapper);
      this.logger.log(
        `handleDeviceUpdate successfully: ${content.length} device(s) - IDs: ${content
          .map((item) => item.id)
          .join(', ')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handleDeviceUpdate: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  override async handleDeviceDelete(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as MewpDevice[];
      if (!content.length) return;
      this.logger.log(
        `Processing handleDeviceDelete: ${content.length} device(s) - IDs: ${content
          .map((item) => item.id)
          .join(', ')}`,
      );
      await this.mcpService.deleteDevices(content, this.deviceMapper);
      this.logger.log(
        `handleDeviceDelete successfully: ${content.length} device(s) - IDs: ${content
          .map((item) => item.id)
          .join(', ')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handleDeviceDelete: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  override async handleSoftwareCreate(_message: {
    content: Buffer;
  }): Promise<void> {
    throw new Error('Not implemented for MEWP module');
  }

  override async handleSoftwareUpdate(_message: {
    content: Buffer;
  }): Promise<void> {
    throw new Error('Not implemented for MEWP module');
  }

  override async handleSoftwareDelete(_message: {
    content: Buffer;
  }): Promise<void> {
    throw new Error('Not implemented for MEWP module');
  }

  override async handleMeasurementCreate(_message: {
    content: Buffer;
  }): Promise<void> {
    throw new Error('Not implemented for MEWP module - no measurements');
  }
}
