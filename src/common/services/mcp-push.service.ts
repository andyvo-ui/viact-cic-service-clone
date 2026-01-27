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
    const measurementCreated = routingKeys.measurement_created;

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

    if (measurementCreated) {
      subscriptions.push({
        routingKey: measurementCreated,
        handler: async (message: { content: Buffer }) =>
          this.handleMeasurementCreate(message),
      });
    }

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

  async handleAlertCreate(message: { content: Buffer }): Promise<void> {
    this.baseLogger.error(
      `handleAlertCreate is not implemented in ${this.constructor.name}`,
    );
    throw new Error(
      `handleAlertCreate is not implemented in ${this.constructor.name}`,
    );
  }

  async handleAlertUpdate(message: { content: Buffer }): Promise<void> {
    this.baseLogger.error(
      `handleAlertUpdate is not implemented in ${this.constructor.name}`,
    );
    throw new Error(
      `handleAlertUpdate is not implemented in ${this.constructor.name}`,
    );
  }

  async handleDeviceCreate(message: { content: Buffer }): Promise<void> {
    this.baseLogger.error(
      `handleDeviceCreate is not implemented in ${this.constructor.name}`,
    );
    throw new Error(
      `handleDeviceCreate is not implemented in ${this.constructor.name}`,
    );
  }

  async handleDeviceUpdate(message: { content: Buffer }): Promise<void> {
    this.baseLogger.error(
      `handleDeviceUpdate is not implemented in ${this.constructor.name}`,
    );
    throw new Error(
      `handleDeviceUpdate is not implemented in ${this.constructor.name}`,
    );
  }

  async handleDeviceDelete(message: { content: Buffer }): Promise<void> {
    this.baseLogger.error(
      `handleDeviceDelete is not implemented in ${this.constructor.name}`,
    );
    throw new Error(
      `handleDeviceDelete is not implemented in ${this.constructor.name}`,
    );
  }

  // Software methods (must be implemented by software-based modules)
  async handleSoftwareCreate(message: { content: Buffer }): Promise<void> {
    this.baseLogger.error(
      `handleSoftwareCreate is not implemented in ${this.constructor.name}`,
    );
    throw new Error(
      `handleSoftwareCreate is not implemented in ${this.constructor.name}`,
    );
  }

  async handleSoftwareUpdate(message: { content: Buffer }): Promise<void> {
    this.baseLogger.error(
      `handleSoftwareUpdate is not implemented in ${this.constructor.name}`,
    );
    throw new Error(
      `handleSoftwareUpdate is not implemented in ${this.constructor.name}`,
    );
  }

  async handleSoftwareDelete(message: { content: Buffer }): Promise<void> {
    this.baseLogger.error(
      `handleSoftwareDelete is not implemented in ${this.constructor.name}`,
    );
    throw new Error(
      `handleSoftwareDelete is not implemented in ${this.constructor.name}`,
    );
  }

  async handleMeasurementCreate(message: { content: Buffer }): Promise<void> {
    this.baseLogger.error(
      `handleMeasurementCreate is not implemented in ${this.constructor.name}`,
    );
    throw new Error(
      `handleMeasurementCreate is not implemented in ${this.constructor.name}`,
    );
  }
}
