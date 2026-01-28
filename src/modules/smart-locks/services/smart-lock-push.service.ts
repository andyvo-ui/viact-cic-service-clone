import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IRabbitMQRoutingKey } from '../../../config/rabbitmq.config';
import type { IMessageQueueService } from '../../../common/interfaces/message-queue.interface';
import { McpService } from '../../mcp/services/mcp.service';
import { SmartLockAlertMapper } from '../mappers/smart-lock-alert.mapper';
import { SmartLockDeviceMapper } from '../mappers/smart-lock-device.mapper';
import { SmartLockAlertEvent } from '../entities/smart-lock-alert-event.interface';
import { SmartLockDeviceInfo } from '../entities/smart_lock_device_info.entity';
import { McpPushService } from 'src/common/services/mcp-push.service';

@Injectable()
export class SmartLockPushService
  extends McpPushService
  implements OnModuleInit
{
  private readonly logger = new Logger(SmartLockPushService.name);

  constructor(
    @Inject('IMessageQueueService')
    readonly messageQueueService: IMessageQueueService,
    readonly configService: ConfigService,
    private readonly mcpService: McpService,
    private readonly alertMapper: SmartLockAlertMapper,
    private readonly deviceMapper: SmartLockDeviceMapper,
  ) {
    super(configService, messageQueueService);
  }

  async onModuleInit(): Promise<void> {
    const routingKeys = this.configService.get<IRabbitMQRoutingKey>(
      'rabbitmq.routingKey.smartLock',
    ) as IRabbitMQRoutingKey;
    await this.initQueue(routingKeys);
  }

  override async handleAlertCreate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as SmartLockAlertEvent[];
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
      ) as SmartLockAlertEvent[];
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
      const content = JSON.parse(
        message.content.toString(),
      ) as SmartLockDeviceInfo[];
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
      ) as SmartLockDeviceInfo[];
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
      ) as SmartLockDeviceInfo[];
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

  override async handleSoftwareCreate(message: {
    content: Buffer;
  }): Promise<void> {
    throw new Error('Not implemented for smart lock module');
  }

  override async handleSoftwareUpdate(message: {
    content: Buffer;
  }): Promise<void> {
    throw new Error('Not implemented for smart lock module');
  }

  override async handleSoftwareDelete(message: {
    content: Buffer;
  }): Promise<void> {
    throw new Error('Not implemented for smart lock module');
  }
}
