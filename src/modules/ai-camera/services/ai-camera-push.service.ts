import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { IMessageQueueService } from '../../../common/interfaces/message-queue.interface';
import { IRabbitMQRoutingKey } from '../../../config/rabbitmq.config';
import Detection from '../entities/detection.entity';
import { McpService } from '../../mcp/mcp.service';
import { AiCameraAlertMapper } from '../mappers/ai-camera-alert.mapper';

@Injectable()
export class AiMonitoringPushService implements OnModuleInit {
  private readonly logger = new Logger(AiMonitoringPushService.name);

  constructor(
    @Inject('IMessageQueueService')
    private readonly messageQueueService: IMessageQueueService,
    private readonly configService: ConfigService,
    private readonly mcpService: McpService,
    private readonly aiCameraAlertMapper: AiCameraAlertMapper,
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
          await this.handleAiCameraAlertPushMessage(message);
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

  private async handleAiCameraAlertPushMessage(message: {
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
      console.log('detectionsWithVideoUrl', detectionsWithVideoUrl);
      if (detectionsWithVideoUrl.length > 0) {
        await this.mcpService.pushAlertMedias(
          detectionsWithVideoUrl,
          this.aiCameraAlertMapper,
        );
      }
    } catch (error) {
      this.logger.error(
        `Error handleAiCameraAlertPushMessage: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }
}
