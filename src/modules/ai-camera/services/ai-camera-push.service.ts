import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { IMessageQueueService } from '../../../common/interfaces/message-queue.interface';
import { IRabbitMQRoutingKey } from '../../../config/rabbitmq.config';
import Detection from '../entities/detection.entity';
import { McpService } from '../../mcp/mcp.service';
import { AiCameraAlertMapper } from '../mappers/ai-camera-alert.mapper';
import { Monitor } from '../entities/monitor.entity';
import { AiCameraDeviceMapper } from '../mappers/ai-camera-device.mapper';

@Injectable()
export class AiMonitoringPushService implements OnModuleInit {
  private readonly logger = new Logger(AiMonitoringPushService.name);

  constructor(
    @Inject('IMessageQueueService')
    private readonly messageQueueService: IMessageQueueService,
    private readonly configService: ConfigService,
    private readonly mcpService: McpService,
    private readonly aiCameraAlertMapper: AiCameraAlertMapper,
    private readonly aiCameraDeviceMapper: AiCameraDeviceMapper,
  ) {}

  async onModuleInit(): Promise<void> {
    const exchangeName =
      this.configService.get<string>('rabbitmq.exchange.name') || '';
    if (!exchangeName) {
      throw new Error('RabbitMQ exchange name is not configured');
    }

    const aiCameraRoutingKeys = this.configService.get<IRabbitMQRoutingKey>(
      'rabbitmq.routingKey.aiCamera',
    ) as IRabbitMQRoutingKey;

    const alertCreatedRoutingKey = aiCameraRoutingKeys.alert_created;
    const alertUpdatedRoutingKey = aiCameraRoutingKeys.alert_updated;
    const deviceCreatedRoutingKey = aiCameraRoutingKeys.device_created;
    const deviceUpdatedRoutingKey = aiCameraRoutingKeys.device_updated;
    const deviceDeletedRoutingKey = aiCameraRoutingKeys.device_deleted;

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
          await this.handleAiCameraAlertPush(message);
        },
      },
      {
        routingKey: alertUpdatedRoutingKey,
        handler: async (message: {
          content: Buffer;
          fields: Record<string, unknown>;
          properties: Record<string, unknown>;
        }) => {
          await this.handleAiCameraEditAlertPushMessage(message);
        },
      },
      {
        routingKey: deviceCreatedRoutingKey,
        handler: async (message: {
          content: Buffer;
          fields: Record<string, unknown>;
          properties: Record<string, unknown>;
        }) => {
          await this.handleAiCameraDeviceCreateMessage(message);
        },
      },
      {
        routingKey: deviceUpdatedRoutingKey,
        handler: async (message: {
          content: Buffer;
          fields: Record<string, unknown>;
          properties: Record<string, unknown>;
        }) => {
          await this.handleAiCameraDeviceUpdateMessage(message);
        },
      },
      {
        routingKey: deviceDeletedRoutingKey,
        handler: async (message: {
          content: Buffer;
          fields: Record<string, unknown>;
          properties: Record<string, unknown>;
        }) => {
          await this.handleAiCameraDeviceDeleteMessage(message);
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

  private async handleAiCameraAlertPush(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as Detection[];

      if (content.length === 0) {
        return;
      }

      // STEP 1: Push alerts to MCP
      await this.mcpService.pushAlerts(content, this.aiCameraAlertMapper);

      this.logger.log(
        `[handleAiCameraAlertPushMessage STEP 1] successfully: ${content
          .map((detection) => detection.id)
          .join(',')}`,
      );

      // STEP 2: Push Media Alerts, for only detections with video url
      const detectionsWithVideoUrl = content.filter(
        (detection) => detection.video_url,
      );
      if (detectionsWithVideoUrl.length > 0) {
        await this.mcpService.pushAlertMedias(
          detectionsWithVideoUrl,
          this.aiCameraAlertMapper,
        );
      }
      this.logger.log(
        `[handleAiCameraAlertPushMessage STEP 2] successfully: ${detectionsWithVideoUrl.map((detection) => `${detection.id} - ${detection.video_url}`).join(',')}`,
      );
    } catch (error) {
      this.logger.error(
        `Error handleAiCameraAlertPushMessage: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
      throw error;
    }
  }

  private async handleAiCameraEditAlertPushMessage(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as Detection[];

      if (content.length === 0) {
        return;
      }

      await this.mcpService.updateAlerts(content, this.aiCameraAlertMapper);

      this.logger.log(
        `handleAiCameraEditAlertPushMessage successfully: ${content
          .map((detection) => detection.id)
          .join(',')}`,
      );
    } catch (error) {
      this.logger.error(
        `Error handleAiCameraEditAlertPushMessage: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
      throw error;
    }
  }

  private async handleAiCameraDeviceCreateMessage(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as Monitor[];
      if (!content.length) return;

      await this.mcpService.pushDevices(content, this.aiCameraDeviceMapper);

      this.logger.log(
        `handleAiCameraDeviceCreateMessage successfully: ${content
          .map((item) => item.sn)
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

  private async handleAiCameraDeviceUpdateMessage(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as Monitor[];
      if (!content.length) return;

      await this.mcpService.updateDevices(content, this.aiCameraDeviceMapper);

      this.logger.log(
        `handleAiCameraDeviceUpdateMessage successfully: ${content
          .map((item) => item.sn)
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

  private async handleAiCameraDeviceDeleteMessage(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as Monitor[];
      if (!content.length) return;

      await this.mcpService.deleteDevices(content, this.aiCameraDeviceMapper);

      this.logger.log(
        `handleAiCameraDeviceDeleteMessage successfully: ${content
          .map((item) => item.sn)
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
