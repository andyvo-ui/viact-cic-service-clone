import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { IMessageQueueService } from '../../../common/interfaces/message-queue.interface';
import { IRabbitMQRoutingKey } from '../../../config/rabbitmq.config';
import Inventory from '../entities/inventory.entity';
import InventoryReminder from '../entities/inventory-reminder.entity';
import { McpService } from '../../mcp/services/mcp.service';
import { PlantToolAlertMapper } from '../mappers/plant-tool-alert.mapper';
import { PlantToolSoftwareMapper } from '../mappers/plant-tool-software.mapper';
import { McpPushService } from 'src/common/services/mcp-push.service';
import { CicSoftwareCategory } from '../../mcp/enums/software-category.enum';

@Injectable()
export class DigitalizedTrackingPushService
  extends McpPushService
  implements OnModuleInit
{
  private readonly logger = new Logger(DigitalizedTrackingPushService.name);

  constructor(
    @Inject('IMessageQueueService')
    readonly messageQueueService: IMessageQueueService,
    readonly configService: ConfigService,
    private readonly mcpService: McpService,
    private readonly plantToolAlertMapper: PlantToolAlertMapper,
    private readonly plantToolSoftwareMapper: PlantToolSoftwareMapper,
  ) {
    super(configService, messageQueueService);
  }

  async onModuleInit(): Promise<void> {
    const routingKeys = this.configService.get<IRabbitMQRoutingKey>(
      'rabbitmq.routingKey.digitalizedTrackingSystem',
    ) as IRabbitMQRoutingKey;
    await this.initQueue(routingKeys);
  }

  override async handleAlertCreate(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as InventoryReminder[];

      if (content.length === 0) {
        return;
      }

      // STEP 1: Push alerts to MCP
      await this.mcpService.pushAlerts(content, this.plantToolAlertMapper);
    } catch (error) {
      this.logger.error(
        `Error handleAlertCreate: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
      throw error; // Rethrow to trigger RabbitMQ retry mechanism
    }
  }

  override async handleAlertUpdate(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as InventoryReminder[];

      if (content.length === 0) {
        return;
      }

      await this.mcpService.updateAlerts(content, this.plantToolAlertMapper);
    } catch (error) {
      this.logger.error(
        `Error handleAlertUpdate: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
      throw error; // Rethrow to trigger RabbitMQ retry mechanism
    }
  }

  // ==================== SOFTWARE HANDLERS ====================
  // Digitalized-tracking-system is SOFTWARE, not device

  override async handleSoftwareCreate(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as Inventory[];
      if (!content.length) return;

      await this.mcpService.pushSoftware(
        content,
        this.plantToolSoftwareMapper,
        CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM,
      );
    } catch (error) {
      this.logger.error(
        `Error handleSoftwareCreate: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error; // Rethrow to trigger RabbitMQ retry mechanism
    }
  }

  override async handleSoftwareUpdate(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as Inventory[];
      if (!content.length) return;

      await this.mcpService.updateSoftware(
        content,
        this.plantToolSoftwareMapper,
        CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM,
      );
    } catch (error) {
      this.logger.error(
        `Error handleSoftwareUpdate: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error; // Rethrow to trigger RabbitMQ retry mechanism
    }
  }

  override async handleSoftwareDelete(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as Inventory[];
      if (!content.length) return;

      await this.mcpService.deleteSoftware(
        content,
        this.plantToolSoftwareMapper,
        CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM,
      );
    } catch (error) {
      this.logger.error(
        `Error handleSoftwareDelete: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error; // Rethrow to trigger RabbitMQ retry mechanism
    }
  }

  override async handleDeviceCreate(): Promise<void> {
    this.logger.warn(
      'handleDeviceCreate called on software module - this should not happen',
    );
  }

  override async handleDeviceUpdate(): Promise<void> {
    this.logger.warn(
      'handleDeviceUpdate called on software module - this should not happen',
    );
  }

  override async handleDeviceDelete(): Promise<void> {
    this.logger.warn(
      'handleDeviceDelete called on software module - this should not happen',
    );
  }
}
