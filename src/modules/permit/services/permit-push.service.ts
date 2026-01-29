import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IRabbitMQRoutingKey } from '../../../config/rabbitmq.config';
import type { IMessageQueueService } from '../../../common/interfaces/message-queue.interface';
import { McpService } from '../../mcp/services/mcp.service';
import { PermitSoftwareMapper } from '../mappers/permit-software.mapper';
import { PermitAlertMapper } from '../mappers/permit-alert.mapper';
import { Permit } from '../entities/permit.entity';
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
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      const content = JSON.parse(message.content.toString());

      await this.mcpService.pushSoftware(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        new Permit(content),
        this.softwareMapper,
        CicSoftwareCategory.E_PERMIT,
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
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      const content = JSON.parse(message.content.toString());

      await this.mcpService.updateSoftware(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        new Permit(content),
        this.softwareMapper,
        CicSoftwareCategory.E_PERMIT,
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
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      const content = JSON.parse(message.content.toString());

      await this.mcpService.deleteSoftware(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        new Permit(content),
        this.softwareMapper,
        CicSoftwareCategory.E_PERMIT,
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
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      const content = JSON.parse(message.content.toString());
      if (!Array.isArray(content) || content.length === 0) {
        return;
      }
      // Pass plain objects directly - mapper will handle the transformation
      await this.mcpService.pushAlerts(content, this.alertMapper);

      this.logger.log(
        `handleAlertCreate successfully: ${content.map((log: { id?: string }) => log.id).join(',')}`,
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

  override async handleAlertUpdate(_message: {
    content: Buffer;
  }): Promise<void> {
    this.logger.error(
      'handleAlertUpdate not implemented for PermitPushService',
    );
    throw new Error(
      'handleAlertUpdate not implemented for permit module - only handleAlertCreate is implemented',
    );
  }

  /**
   * Device handlers - NOT IMPLEMENTED for permit module
   * Permits are software-based, not device-based
   */
  override async handleDeviceCreate(_message: {
    content: Buffer;
  }): Promise<void> {
    this.logger.error(
      'handleDeviceCreate not implemented for PermitPushService',
    );
    throw new Error(
      'handleDeviceCreate not implemented for permit module - permits are software-based, not device-based',
    );
  }

  override async handleDeviceUpdate(_message: {
    content: Buffer;
  }): Promise<void> {
    this.logger.error(
      'handleDeviceUpdate not implemented for PermitPushService',
    );
    throw new Error(
      'handleDeviceUpdate not implemented for permit module - permits are software-based, not device-based',
    );
  }

  override async handleDeviceDelete(_message: {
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
