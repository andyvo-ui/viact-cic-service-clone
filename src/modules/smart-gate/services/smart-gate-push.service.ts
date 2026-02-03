import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { IMessageQueueService } from '../../../common/interfaces/message-queue.interface';
import { IRabbitMQRoutingKey } from '../../../config/rabbitmq.config';
import { McpService } from '../../mcp/services/mcp.service';
import { SmartGateAlertMapper } from '../mappers/smart-gate-alert.mapper';
import { SmartGateDeviceMapper } from '../mappers/smart-gate-device.mapper';
import {
  ISmartGateEventLog,
  SmartGateEventLog,
} from '../entities/smart-gate-event-log.entity';
import { ISmartGateDevice } from '../entities/smart-gate-device.entity';
import { McpPushService } from '../../../common/services/mcp-push.service';

@Injectable()
export class SmartGatePushService
  extends McpPushService
  implements OnModuleInit
{
  private readonly logger = new Logger(SmartGatePushService.name);

  constructor(
    @Inject('IMessageQueueService')
    readonly messageQueueService: IMessageQueueService,
    readonly configService: ConfigService,
    private readonly mcpService: McpService,
    private readonly aiCameraAlertMapper: SmartGateAlertMapper,
    private readonly aiCameraDeviceMapper: SmartGateDeviceMapper,
  ) {
    super(configService, messageQueueService);
  }

  async onModuleInit(): Promise<void> {
    const routingKeys = this.configService.get<IRabbitMQRoutingKey>(
      'rabbitmq.routingKey.smartGate',
    ) as IRabbitMQRoutingKey;
    await this.initQueue(routingKeys);
  }

  override async handleAlertCreate(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    this.logger.log(`handleAlertPush: ${message.content.toString()}`);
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
        `[handleAlertPush] successfully: ${content
          .map((eventLog) => eventLog.id)
          .join(',')}`,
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
    this.logger.log(`handleAlertEdit: ${message.content.toString()}`);
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as SmartGateEventLog[];

      if (content.length === 0) {
        return;
      }

      await this.mcpService.updateAlerts(content, this.aiCameraAlertMapper);

      this.logger.log(
        `handleAlertEdit successfully: ${content
          .map((eventLog) => eventLog.id)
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
      const content = JSON.parse(
        message.content.toString(),
      ) as ISmartGateDevice[];
      if (!content.length) return;

      await this.mcpService.pushDevices(content, this.aiCameraDeviceMapper);

      this.logger.log(
        `handleDeviceCreate successfully: ${content
          .map((device) => device.id)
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
    this.logger.log(`handleDeviceUpdate: ${message.content.toString()}`);
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as ISmartGateDevice[];
      if (!content.length) return;

      await this.mcpService.updateDevices(content, this.aiCameraDeviceMapper);

      this.logger.log(
        `handleDeviceUpdate successfully: ${content
          .map((item) => item.id)
          .join(',')}`,
      );
    } catch (error) {
      this.logger.error(
        `Error handleDeviceUpdate: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
    }
  }

  override async handleDeviceDelete(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    this.logger.log(`handleDeviceDelete: ${message.content.toString()}`);
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as ISmartGateDevice[];
      if (!content.length) return;

      await this.mcpService.deleteDevices(content, this.aiCameraDeviceMapper);

      this.logger.log(
        `handleDeviceDelete successfully: ${content
          .map((item) => item.id)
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
    throw new Error('Not implemented for smart gate module');
  }

  override async handleSoftwareUpdate(message: {
    content: Buffer;
  }): Promise<void> {
    throw new Error('Not implemented for smart gate module');
  }

  override async handleSoftwareDelete(message: {
    content: Buffer;
  }): Promise<void> {
    throw new Error('Not implemented for smart gate module');
  }
}
