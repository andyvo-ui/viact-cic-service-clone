import { ConfigService } from '@nestjs/config';
import { IRabbitMQRoutingKey } from 'src/config/rabbitmq.config';
import { IMessageQueueService } from '../interfaces/message-queue.interface';
import { Logger } from '@nestjs/common';

export abstract class McpPushService {
  private readonly baseLogger = new Logger(McpPushService.name);

  constructor(
    protected readonly configService: ConfigService,
    protected readonly messageQueueService: IMessageQueueService,
  ) {}

  async initQueue(routingKeys: IRabbitMQRoutingKey) {
    const exchangeName =
      this.configService.get<string>('rabbitmq.exchange.name') || '';
    const prefix = this.configService.get<string>('rabbitmq.prefix') || 'dev';
    if (!exchangeName) {
      throw new Error('RabbitMQ exchange name is not configured');
    }
    const finalExchangeName = `${prefix}.${exchangeName}`;

    const alertCreated = routingKeys.alert_created;
    const alertUpdated = routingKeys.alert_updated;
    const deviceCreated = routingKeys.device_created;
    const deviceUpdated = routingKeys.device_updated;
    const deviceDeleted = routingKeys.device_deleted;

    // Software routing keys (optional - for software-based modules)
    const softwareCreated = routingKeys.software_created;
    const softwareUpdated = routingKeys.software_updated;
    const softwareDeleted = routingKeys.software_deleted;

    const maxRetryCount =
      this.configService.get<number>('rabbitmq.queue.maxRetryCount') || 3;
    const draftQueueSuffix =
      this.configService.get<string>('rabbitmq.queue.draftQueueSuffix') ||
      'draft';

    type Subscription = {
      routingKey: string;
      handler: (message: { content: Buffer }) => Promise<void>;
    };

    const subscriptions: Subscription[] = [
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
      // Device subscriptions (if routing keys exist - for device-based modules)
      ...(deviceCreated
        ? [
            {
              routingKey: deviceCreated,
              handler: async (message: { content: Buffer }) =>
                this.handleDeviceCreate(message),
            },
          ]
        : []),
      ...(deviceUpdated
        ? [
            {
              routingKey: deviceUpdated,
              handler: async (message: { content: Buffer }) =>
                this.handleDeviceUpdate(message),
            },
          ]
        : []),
      ...(deviceDeleted
        ? [
            {
              routingKey: deviceDeleted,
              handler: async (message: { content: Buffer }) =>
                this.handleDeviceDelete(message),
            },
          ]
        : []),
      // Software subscriptions (if routing keys exist - for software-based modules)
      ...(softwareCreated
        ? [
            {
              routingKey: softwareCreated,
              handler: async (message: { content: Buffer }) =>
                this.handleSoftwareCreate(message),
            },
          ]
        : []),
      ...(softwareUpdated
        ? [
            {
              routingKey: softwareUpdated,
              handler: async (message: { content: Buffer }) =>
                this.handleSoftwareUpdate(message),
            },
          ]
        : []),
      ...(softwareDeleted
        ? [
            {
              routingKey: softwareDeleted,
              handler: async (message: { content: Buffer }) =>
                this.handleSoftwareDelete(message),
            },
          ]
        : []),
    ];

    for (const subscription of subscriptions) {
      const queueName = this.messageQueueService.getQueueName(
        subscription.routingKey,
      );

      await this.messageQueueService.subscribe(
        {
          queue: queueName,
          exchange: finalExchangeName,
          routingKey: subscription.routingKey,
          exchangeType: 'topic',
          enableRetry: true,
          maxRetryCount,
          draftQueueSuffix,
        },
        subscription.handler,
      );

      this.baseLogger.log(
        `Subscribed to queue ${queueName} (exchange: ${finalExchangeName}, routingKey: ${subscription.routingKey})`,
      );
    }
  }

  abstract handleAlertCreate(message: { content: Buffer }): Promise<void>;
  abstract handleAlertUpdate(message: { content: Buffer }): Promise<void>;
  abstract handleDeviceCreate(message: { content: Buffer }): Promise<void>;
  abstract handleDeviceUpdate(message: { content: Buffer }): Promise<void>;
  abstract handleDeviceDelete(message: { content: Buffer }): Promise<void>;

  // Software methods (optional - default implementation does nothing)
  // Software-based modules should override these
  async handleSoftwareCreate(message: { content: Buffer }): Promise<void> {
    // Default: no-op for device-based modules
  }
  async handleSoftwareUpdate(message: { content: Buffer }): Promise<void> {
    // Default: no-op for device-based modules
  }
  async handleSoftwareDelete(message: { content: Buffer }): Promise<void> {
    // Default: no-op for device-based modules
  }
}
