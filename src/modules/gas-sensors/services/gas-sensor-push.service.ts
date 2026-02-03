import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IRabbitMQRoutingKey } from '../../../config/rabbitmq.config';
import type { IMessageQueueService } from '../../../common/interfaces/message-queue.interface';
import { McpService } from '../../mcp/services/mcp.service';
import { CmpOAuthService } from '../../mcp/services/cmp-oauth.service';
import { GasSensorAlertMapper } from '../mappers/gas-sensor-alert.mapper';
import { GasSensorDeviceMapper } from '../mappers/gas-sensor-device.mapper';
import { GasSensorMeasurementMapper } from '../mappers/gas-sensor-measurement.mapper';
import { GasMeterAlertEvent } from '../entities/gas-meter-alert-event.interface';
import { GasDeviceWithMapping } from '../entities/gas-device.interface';
import { GasMeterEvent } from '../entities/gas-meter-event.interface';
import { McpPushService } from 'src/common/services/mcp-push.service';

@Injectable()
export class GasSensorPushService
  extends McpPushService
  implements OnModuleInit
{
  private readonly logger = new Logger(GasSensorPushService.name);

  constructor(
    @Inject('IMessageQueueService')
    readonly messageQueueService: IMessageQueueService,
    readonly configService: ConfigService,
    private readonly mcpService: McpService,
    private readonly cmpOAuthService: CmpOAuthService,
    private readonly alertMapper: GasSensorAlertMapper,
    private readonly deviceMapper: GasSensorDeviceMapper,
    private readonly measurementMapper: GasSensorMeasurementMapper,
  ) {
    super(configService, messageQueueService);
  }

  async onModuleInit(): Promise<void> {
    const routingKeys = this.configService.get<IRabbitMQRoutingKey>(
      'rabbitmq.routingKey.gasSensor',
    ) as IRabbitMQRoutingKey;
    await this.initQueue(routingKeys);
  }

  override async handleAlertCreate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as GasMeterAlertEvent[];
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

  override async handleAlertUpdate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as GasMeterAlertEvent[];
      if (!content.length) return;
      await this.mcpService.updateAlerts(content, this.alertMapper);
      this.logger.log(
        `handleAlertUpdate successfully: ${content
          .map((item) => item.id)
          .join(',')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handleAlertUpdate: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  override async handleDeviceCreate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as GasDeviceWithMapping[];
      if (!content.length) return;
      await this.mcpService.pushDevices(content, this.deviceMapper);
      this.logger.log(
        `handleDeviceCreate successfully: ${content
          .map((item) => item.device_id)
          .join(',')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handleDeviceCreate: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  override async handleDeviceUpdate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as GasDeviceWithMapping[];
      if (!content.length) return;
      await this.mcpService.updateDevices(content, this.deviceMapper);
      this.logger.log(
        `handleDeviceUpdate successfully: ${content
          .map((item) => item.device_id)
          .join(',')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handleDeviceUpdate: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  override async handleDeviceDelete(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(
        message.content.toString(),
      ) as GasDeviceWithMapping[];
      if (!content.length) return;
      await this.mcpService.deleteDevices(content, this.deviceMapper);
      this.logger.log(
        `handleDeviceDelete successfully: ${content
          .map((item) => item.device_id)
          .join(',')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handleDeviceDelete: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  /**
   * Handle measurement push messages from RabbitMQ
   * Transforms GasMeterEvent data to CMP measurement format and pushes to API
   */
  override async handleMeasurementCreate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const events = this.parseMeasurementMessage(message);
      if (!events.length) return;

      const measurements =
        await this.measurementMapper.toCmpMeasurements(events);
      if (!measurements.length) return;

      await this.cmpOAuthService.callApi(
        '/api/v1/measurements',
        'POST',
        measurements,
      );

      this.logger.log(
        `handleMeasurementCreate successfully: ${measurements.length} device measurement group(s)`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handleMeasurementCreate: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  private parseMeasurementMessage(message: {
    content: Buffer;
  }): GasMeterEvent[] {
    const messageContent = JSON.parse(message.content.toString()) as
      | GasMeterEvent
      | GasMeterEvent[];
    return Array.isArray(messageContent) ? messageContent : [messageContent];
  }
}
