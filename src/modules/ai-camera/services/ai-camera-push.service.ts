import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { IMessageQueueService } from '../../../common/interfaces/message-queue.interface';
import { IRabbitMQRoutingKey } from '../../../config/rabbitmq.config';
import Detection from '../entities/detection.entity';
import { McpService } from '../../mcp/services/mcp.service';
import { AiCameraAlertMapper } from '../mappers/ai-camera-alert.mapper';
import { Monitor } from '../entities/monitor.entity';
import { AiCameraDeviceMapper } from '../mappers/ai-camera-device.mapper';
import { McpPushService } from 'src/common/services/mcp-push.service';

@Injectable()
export class AiMonitoringPushService
  extends McpPushService
  implements OnModuleInit
{
  private readonly logger = new Logger(AiMonitoringPushService.name);

  constructor(
    @Inject('IMessageQueueService')
    readonly messageQueueService: IMessageQueueService,
    readonly configService: ConfigService,
    private readonly mcpService: McpService,
    private readonly aiCameraAlertMapper: AiCameraAlertMapper,
    private readonly aiCameraDeviceMapper: AiCameraDeviceMapper,
  ) {
    super(configService, messageQueueService);
  }

  async onModuleInit(): Promise<void> {
    const routingKeys = this.configService.get<IRabbitMQRoutingKey>(
      'rabbitmq.routingKey.aiCamera',
    ) as IRabbitMQRoutingKey;
    await this.initQueue(routingKeys);
  }

  override async handleAlertCreate(message: {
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
        `[handleAlertPush STEP 1] successfully: ${content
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
        `[handleAlertPush STEP 2] successfully: ${detectionsWithVideoUrl.map((detection) => `${detection.id} - ${detection.video_url}`).join(',')}`,
      );
    } catch (error) {
      this.logger.error(
        `Error handleAlertPush: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }

  override async handleAlertUpdate(message: {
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
        `handleAlertEdit successfully: ${content
          .map((detection) => detection.id)
          .join(',')}`,
      );
    } catch (error) {
      this.logger.error(
        `Error handleAlertEdit: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }

  override async handleDeviceCreate(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    this.logger.log(`handleDeviceCreate: ${message.content.toString()}`);
    try {
      const content = JSON.parse(message.content.toString()) as Monitor[];
      if (!content.length) return;

      await this.mcpService.pushDevices(content, this.aiCameraDeviceMapper);

      this.logger.log(
        `handleDeviceCreate successfully: ${content
          .map((item) => item.sn)
          .join(',')}`,
      );
    } catch (error) {
      this.logger.error(
        `Error handleDeviceCreate: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
    }
  }

  override async handleDeviceUpdate(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as Monitor[];
      if (!content.length) return;

      await this.mcpService.updateDevices(content, this.aiCameraDeviceMapper);

      this.logger.log(
        `handleDeviceUpdate successfully: ${content
          .map((item) => item.sn)
          .join(',')}`,
      );
    } catch (error) {
      this.logger.error(
        `Error handleDeviceUpdate: ${
          error instanceof Error ? error.message : 'Unknown error'
        } with content ${JSON.stringify(error)}`,
      );
    }
  }

  override async handleDeviceDelete(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as Monitor[];
      if (!content.length) return;

      await this.mcpService.deleteDevices(content, this.aiCameraDeviceMapper);

      this.logger.log(
        `handleDeviceDelete successfully: ${content
          .map((item) => item.sn)
          .join(',')}`,
      );
    } catch (error) {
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
    throw new Error('Not implemented for ai camera module');
  }

  override async handleSoftwareUpdate(message: {
    content: Buffer;
  }): Promise<void> {
    throw new Error('Not implemented for ai camera module');
  }

  override async handleSoftwareDelete(message: {
    content: Buffer;
  }): Promise<void> {
    throw new Error('Not implemented for ai camera module');
  }
}
