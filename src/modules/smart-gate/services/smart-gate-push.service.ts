import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { IMessageQueueService } from '../../../common/interfaces/message-queue.interface';
import { IRabbitMQRoutingKey } from '../../../config/rabbitmq.config';
import { McpService } from '../../mcp/mcp.service';
import { SmartGateAlertMapper } from '../mappers/smart-gate-alert.mapper';
import { SmartGateDeviceMapper } from '../mappers/smart-gate-device.mapper';
import {
  ISmartGateEventLog,
  SmartGateEventLog,
} from '../entities/smart-gate-event-log.entity';
import { ISmartGateDevice } from '../entities/smart-gate-device.entity';

@Injectable()
export class SmartGatePushService implements OnModuleInit {
  private readonly logger = new Logger(SmartGatePushService.name);

  constructor(
    @Inject('IMessageQueueService')
    private readonly messageQueueService: IMessageQueueService,
    private readonly configService: ConfigService,
    private readonly mcpService: McpService,
    private readonly aiCameraAlertMapper: SmartGateAlertMapper,
    private readonly aiCameraDeviceMapper: SmartGateDeviceMapper,
  ) {}

  async onModuleInit(): Promise<void> {
    const exchangeName =
      this.configService.get<string>('rabbitmq.exchange.name') || '';
    if (!exchangeName) {
      throw new Error('RabbitMQ exchange name is not configured');
    }

    const smartGateRoutingKeys = this.configService.get<IRabbitMQRoutingKey>(
      'rabbitmq.routingKey.smartGate',
    ) as IRabbitMQRoutingKey;

    const alertCreatedRoutingKey = smartGateRoutingKeys.alert_created;
    const alertUpdatedRoutingKey = smartGateRoutingKeys.alert_updated;
    const deviceCreatedRoutingKey = smartGateRoutingKeys.device_created;
    const deviceUpdatedRoutingKey = smartGateRoutingKeys.device_updated;
    const deviceDeletedRoutingKey = smartGateRoutingKeys.device_deleted;

    const maxRetryCount =
      this.configService.get<number>('rabbitmq.queue.maxRetryCount') || 3;
    const draftQueueSuffix =
      this.configService.get<string>('rabbitmq.queue.draftQueueSuffix') ||
      'draft';

    const subscriptions = [
      {
        routingKey: alertCreatedRoutingKey,
        handler: async (message: {
          content: Buffer;
          fields: Record<string, unknown>;
          properties: Record<string, unknown>;
        }) => {
          await this.handleAlertPush(message);
        },
      },
      {
        routingKey: alertUpdatedRoutingKey,
        handler: async (message: {
          content: Buffer;
          fields: Record<string, unknown>;
          properties: Record<string, unknown>;
        }) => {
          await this.handleAlertEdit(message);
        },
      },
      {
        routingKey: deviceCreatedRoutingKey,
        handler: async (message: {
          content: Buffer;
          fields: Record<string, unknown>;
          properties: Record<string, unknown>;
        }) => {
          await this.handleDeviceCreate(message);
        },
      },
      {
        routingKey: deviceUpdatedRoutingKey,
        handler: async (message: {
          content: Buffer;
          fields: Record<string, unknown>;
          properties: Record<string, unknown>;
        }) => {
          await this.handleDeviceUpdate(message);
        },
      },
      {
        routingKey: deviceDeletedRoutingKey,
        handler: async (message: {
          content: Buffer;
          fields: Record<string, unknown>;
          properties: Record<string, unknown>;
        }) => {
          await this.handleDeviceDelete(message);
        },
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

  private async handleAlertPush(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as ISmartGateEventLog[];

      if (content.length === 0) {
        return;
      }

      // Push alerts to MCP
      await this.mcpService.pushAlerts(content, this.aiCameraAlertMapper);

      this.logger.log(
        `[handleAiCameraAlertPushMessage] successfully: ${content
          .map((eventLog) => eventLog.id)
          .join(',')}`,
      );
    } catch (error) {
      this.logger.error(
        `Error handleAiCameraAlertPushMessage: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
      throw error;
    }
  }

  private async handleAlertEdit(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as SmartGateEventLog[];

      if (content.length === 0) {
        return;
      }

      await this.mcpService.updateAlerts(content, this.aiCameraAlertMapper);

      this.logger.log(
        `handleAiCameraEditAlertPushMessage successfully: ${content
          .map((eventLog) => eventLog.id)
          .join(',')}`,
      );
    } catch (error) {
      this.logger.error(
        `Error handleAiCameraEditAlertPushMessage: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
      throw error;
    }
  }

  private async handleDeviceCreate(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as ISmartGateDevice[];
      if (!content.length) return;

      await this.mcpService.pushDevices(content, this.aiCameraDeviceMapper);

      this.logger.log(
        `handleAiCameraDeviceCreateMessage successfully: ${content
          .map((device) => device.id)
          .join(',')}`,
      );
    } catch (error) {
      this.logger.error(
        `Error handleAiCameraDeviceCreateMessage: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  private async handleDeviceUpdate(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as ISmartGateDevice[];
      if (!content.length) return;

      await this.mcpService.updateDevices(content, this.aiCameraDeviceMapper);

      this.logger.log(
        `handleAiCameraDeviceUpdateMessage successfully: ${content
          .map((item) => item.id)
          .join(',')}`,
      );
    } catch (error) {
      this.logger.error(
        `Error handleAiCameraDeviceUpdateMessage: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  private async handleDeviceDelete(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as ISmartGateDevice[];
      if (!content.length) return;

      await this.mcpService.deleteDevices(content, this.aiCameraDeviceMapper);

      this.logger.log(
        `handleAiCameraDeviceDeleteMessage successfully: ${content
          .map((item) => item.id)
          .join(',')}`,
      );
    } catch (error) {
      this.logger.error(
        `Error handleAiCameraDeviceDeleteMessage: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }
}
