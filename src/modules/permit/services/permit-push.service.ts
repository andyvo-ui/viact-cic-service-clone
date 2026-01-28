import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IRabbitMQRoutingKey } from '../../../config/rabbitmq.config';
import type { IMessageQueueService } from '../../../common/interfaces/message-queue.interface';
import { McpService } from '../../mcp/services/mcp.service';
import { PermitSoftwareMapper } from '../mappers/permit-software.mapper';
import { PermitAlertMapper } from '../mappers/permit-alert.mapper';
import { Permit } from '../entities/permit.entity';
import { PermitLog } from '../entities/permit_log.entity';
import { McpPushService } from '../../../common/services/mcp-push.service';
import { CicSoftwareCategory } from '../../mcp/enums/software-category.enum';

/**
 * PermitPushService handles RabbitMQ message queue subscriptions for permit software events
 *
 * Extends McpPushService to handle software-based operations (permits are software, not devices)
 * - Implements: handleSoftwareCreate, handleSoftwareUpdate, handleSoftwareDelete
 * - Not implemented: handleAlertCreate/Update, handleDeviceCreate/Update/Delete (throws errors)
 *
 * Subscribes to routing keys:
 * - permit.softwares.created
 * - permit.softwares.updated
 * - permit.softwares.deleted
 *
 * Uses PermitSoftwareMapper to transform Permit entities to McpSoftware format
 */
@Injectable()
export class PermitPushService extends McpPushService implements OnModuleInit {
  private readonly logger = new Logger(PermitPushService.name);

  constructor(
    @Inject('IMessageQueueService')
    readonly messageQueueService: IMessageQueueService,
    readonly configService: ConfigService,
    private readonly mcpService: McpService,
    private readonly softwareMapper: PermitSoftwareMapper,
    private readonly alertMapper: PermitAlertMapper,
  ) {
    super(configService, messageQueueService);
  }

  /**
   * Initialize RabbitMQ queue subscriptions on module initialization
   * Subscribes to permit routing keys from config
   */
  async onModuleInit(): Promise<void> {
    const routingKeys = this.configService.get<IRabbitMQRoutingKey>(
      'rabbitmq.routingKey.permit',
    ) as IRabbitMQRoutingKey;
    await this.initQueue(routingKeys);
  }

  /**
   * Handle software creation events from RabbitMQ
   * Transforms Permit entities to McpSoftware format and pushes to MCP API
   *
   * @param message RabbitMQ message containing Permit[] in JSON format
   */
  override async handleSoftwareCreate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as Permit[];
      if (!content.length) return;

      await this.mcpService.pushSoftware(
        content,
        this.softwareMapper,
        CicSoftwareCategory.E_PERMIT,
      );

      this.logger.log(
        `handleSoftwareCreate successfully: ${content
          .map((item) => item.pId)
          .join(',')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handleSoftwareCreate: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  /**
   * Handle software update events from RabbitMQ
   * Transforms Permit entities to McpSoftwareUpdate format and updates in MCP API
   *
   * @param message RabbitMQ message containing Permit[] in JSON format
   */
  override async handleSoftwareUpdate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as Permit[];
      if (!content.length) return;

      await this.mcpService.updateSoftware(
        content,
        this.softwareMapper,
        CicSoftwareCategory.E_PERMIT,
      );

      this.logger.log(
        `handleSoftwareUpdate successfully: ${content
          .map((item) => item.pId)
          .join(',')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handleSoftwareUpdate: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  /**
   * Handle software deletion events from RabbitMQ
   * Transforms Permit entities to McpSoftwareDelete format and deletes from MCP API
   *
   * @param message RabbitMQ message containing Permit[] in JSON format
   */
  override async handleSoftwareDelete(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as Permit[];
      if (!content.length) return;

      await this.mcpService.deleteSoftware(
        content,
        this.softwareMapper,
        CicSoftwareCategory.E_PERMIT,
      );

      this.logger.log(
        `handleSoftwareDelete successfully: ${content
          .map((item) => item.pId)
          .join(',')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handleSoftwareDelete: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  /**
   * Handle alert creation events from RabbitMQ
   * Transforms PermitLog entities to McpAlert format and pushes to MCP API
   *
   * Triggered by: permit.alerts.created routing key
   * Alert Types: EXPIRATION (1), STATUS_CHANGE (2), OTHERS (9)
   *
   * @param message RabbitMQ message containing PermitLog[] in JSON format
   */
  override async handleAlertCreate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as PermitLog[];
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
      throw error;
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  override async handleAlertUpdate(message: {
    content: Buffer;
  }): Promise<void> {
    this.logger.error(
      'handleAlertUpdate not implemented for PermitPushService',
    );
    throw new Error(
      'handleAlertUpdate not implemented for permit module - permits are software-based, not alert-based',
    );
  }

  /**
   * Device handlers - NOT IMPLEMENTED for permit module
   * Permits are software-based, not device-based
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  override async handleDeviceCreate(message: {
    content: Buffer;
  }): Promise<void> {
    this.logger.error(
      'handleDeviceCreate not implemented for PermitPushService',
    );
    throw new Error(
      'handleDeviceCreate not implemented for permit module - permits are software-based, not device-based',
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  override async handleDeviceUpdate(message: {
    content: Buffer;
  }): Promise<void> {
    this.logger.error(
      'handleDeviceUpdate not implemented for PermitPushService',
    );
    throw new Error(
      'handleDeviceUpdate not implemented for permit module - permits are software-based, not device-based',
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  override async handleDeviceDelete(message: {
    content: Buffer;
  }): Promise<void> {
    this.logger.error(
      'handleDeviceDelete not implemented for PermitPushService',
    );
    throw new Error(
      'handleDeviceDelete not implemented for permit module - permits are software-based, not device-based',
    );
  }
}
