import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IRabbitMQRoutingKey } from '../../../config/rabbitmq.config';
import type { IMessageQueueService } from '../../../common/interfaces/message-queue.interface';
import { McpService } from '../../mcp/mcp.service';
import { SmartLockAlertMapper } from '../mappers/smart-lock-alert.mapper';
import { SmartLockDeviceMapper } from '../mappers/smart-lock-device.mapper';
import { SmartLockAlertEvent } from '../entities/smart-lock-alert-event.interface';
import { SmartLockDeviceInfo } from '../entities/smart_lock_device_info.entity';

@Injectable()
export class SmartLockPushService implements OnModuleInit {
  private readonly logger = new Logger(SmartLockPushService.name);

  constructor(
    @Inject('IMessageQueueService')
    private readonly messageQueueService: IMessageQueueService,
    private readonly configService: ConfigService,
    private readonly mcpService: McpService,
    private readonly alertMapper: SmartLockAlertMapper,
    private readonly deviceMapper: SmartLockDeviceMapper,
  ) {}

  async onModuleInit(): Promise<void> {
    const exchangeName =
      this.configService.get<string>('rabbitmq.exchange.name') || '';
    if (!exchangeName) {
      throw new Error('RabbitMQ exchange name is not configured');
    }

    const routingKeys = this.configService.get<IRabbitMQRoutingKey>(
      'rabbitmq.routingKey.smartLock',
    ) as IRabbitMQRoutingKey;

    const alertCreated = routingKeys.alert_created;
    const alertUpdated = routingKeys.alert_updated;
    const deviceCreated = routingKeys.device_created;
    const deviceUpdated = routingKeys.device_updated;
    const deviceDeleted = routingKeys.device_deleted;

    const maxRetryCount =
      this.configService.get<number>('rabbitmq.queue.maxRetryCount') || 3;
    const draftQueueSuffix =
      this.configService.get<string>('rabbitmq.queue.draftQueueSuffix') ||
      'draft';

    const subscriptions = [
      {
        routingKey: alertCreated,
        handler: async (message: { content: Buffer }) =>
          this.handleAlertCreate(message),
      },
      {
        routingKey: alertUpdated,
        handler: async (message: { content: Buffer }) =>
          this.handleAlertUpdate(message),
      },
      {
        routingKey: deviceCreated,
        handler: async (message: { content: Buffer }) =>
          this.handleDeviceCreate(message),
      },
      {
        routingKey: deviceUpdated,
        handler: async (message: { content: Buffer }) =>
          this.handleDeviceUpdate(message),
      },
      {
        routingKey: deviceDeleted,
        handler: async (message: { content: Buffer }) =>
          this.handleDeviceDelete(message),
      },
    ];

    for (const subscription of subscriptions) {
      const queueName = this.messageQueueService.getQueueName(
        subscription.routingKey,
      );

      await this.messageQueueService.subscribe(
        {
          queue: queueName,
          exchange: exchangeName,
          routingKey: subscription.routingKey,
          exchangeType: 'topic',
          enableRetry: true,
          maxRetryCount,
          draftQueueSuffix,
        },
        subscription.handler,
      );

      this.logger.log(
        `Subscribed to queue ${queueName} (exchange: ${exchangeName}, routingKey: ${subscription.routingKey})`,
      );
    }
  }

  private async handleAlertCreate(message: { content: Buffer }): Promise<void> {
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as SmartLockAlertEvent[];
      if (!content.length) return;
      await this.mcpService.pushAlerts(content, this.alertMapper);
      this.logger.log(
        `[SmartLock] push alerts success: ${content
          .map((item) => item.id)
          .join(',')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handling smart lock alert create: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  private async handleAlertUpdate(message: { content: Buffer }): Promise<void> {
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as SmartLockAlertEvent[];
      if (!content.length) return;
      await this.mcpService.updateAlerts(content, this.alertMapper);
      this.logger.log(
        `[SmartLock] update alerts success: ${content
          .map((item) => item.id)
          .join(',')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handling smart lock alert update: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  private async handleDeviceCreate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as SmartLockDeviceInfo[];
      if (!content.length) return;
      await this.mcpService.pushDevices(content, this.deviceMapper);
      this.logger.log(
        `[SmartLock] create devices success: ${content
          .map((item) => item.id)
          .join(',')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handling smart lock device create: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  private async handleDeviceUpdate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as SmartLockDeviceInfo[];
      if (!content.length) return;
      await this.mcpService.updateDevices(content, this.deviceMapper);
      this.logger.log(
        `[SmartLock] update devices success: ${content
          .map((item) => item.id)
          .join(',')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handling smart lock device update: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  private async handleDeviceDelete(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as SmartLockDeviceInfo[];
      if (!content.length) return;
      await this.mcpService.deleteDevices(content, this.deviceMapper);
      this.logger.log(
        `[SmartLock] delete devices success: ${content
          .map((item) => item.id)
          .join(',')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handling smart lock device delete: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }
}
