import {
  Injectable,
  NotFoundException,
  Logger,
  BadRequestException,
  OnModuleInit,
  Inject,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/sequelize';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { WhereOptions } from 'sequelize';
import { GasSensor } from '../entities/gas-sensor.entity';
import { ObjectMapping } from '../../../database/models/object-mapping.model';
import {
  PaginationService,
  PaginationResult,
} from '../../../common/services/pagination.service';
import { PaginationResponseDto } from '../../../common/dto/pagination-response.dto';
import { ClickHouseService } from '../../clickhouse/clickhouse.service';
import { ClickHouseDateTimeService } from '../../../common/services/clickhouse-datetime.service';
import { GasMeterEvent } from '../entities/gas-meter-event.interface';
import {
  MeasurementResponseItemDto,
  MeasurementDto,
} from '../dto/measurement-response.dto';
import {
  MeasurementType,
  MeasurementDataType,
  MEASUREMENT_UNITS,
} from '../constants/measurement-type.constant';
import {
  AlertType,
  parseAlertMessages,
  getAlertTypeFromMessages,
  getAlertMessage,
  MESSAGE_TO_READING_FIELD,
} from '../constants/alert-type.constant';
import {
  GasMeterAlertEvent,
  GasMeterAlertEventWithDevice,
} from '../entities/gas-meter-alert-event.interface';
import { AlertResponseItemDto } from '../dto/alert-response.dto';
import {
  FindDevicesOptions,
  FindMeasurementsOptions,
  FindAlertsOptions,
} from '../entities/find-options.interface';
import { GasDeviceWithMapping } from '../entities/gas-device.interface';
import { PushDeviceRequestDto } from '../dto/push-device-request.dto';
import {
  PushMeasurementRequestDto,
  MEASUREMENT_FIELD_MAP,
  PushMeasurementType,
  PushMeasurementDataType,
} from '../dto/push-measurement-request.dto';
import {
  PushAlertRequestDto,
  PushAlertType,
  PushAlertLevel,
  MESSAGE_TO_ALERT_TYPE,
  ALERT_TYPE_TO_READING_FIELD,
  ALERT_TYPE_TO_MESSAGE,
} from '../dto/push-alert-request.dto';
import { LocationType } from '../constants/location-type.constant';
import type { IMessageQueueService } from '../../../common/interfaces/message-queue.interface';
import { formatTimestampWithTimezone } from '../../../common/utils/timestamp.util';
import { CmpOAuthService } from '../../mcp/services/cmp-oauth.service';

@Injectable()
export class GasSensorsService implements OnModuleInit {
  private readonly logger = new Logger(GasSensorsService.name);
  private readonly tableName: string;
  private readonly alertTableName: string;

  constructor(
    @InjectModel(GasSensor)
    private readonly gasSensorRepository: typeof GasSensor,
    private readonly paginationService: PaginationService,
    private readonly clickhouseService: ClickHouseService,
    private readonly clickHouseDateTimeService: ClickHouseDateTimeService,
    private readonly configService: ConfigService,
    @Inject('IMessageQueueService')
    private readonly messageQueueService: IMessageQueueService,
    private readonly cmpOAuthService: CmpOAuthService,
  ) {
    const database = this.configService.get<string>(
      'clickhouse.database',
      'iot_raw_data',
    );
    this.tableName = `${database}.gas_meter_events`;
    this.alertTableName = `${database}.gas_meter_alert_events`;
  }

  async onModuleInit(): Promise<void> {
    // Push functionality has been moved to GasSensorPushService
    // Commenting out push queue subscriptions - kept for reference
    // await this.subscribeToDevicePushQueue();
    // await this.subscribeToMeasurementPushQueue();
    // await this.subscribeToAlertPushQueue();

    // const activeQueues = this.messageQueueService.getSubscribers();
    // this.logger.log(
    //   `Active message queue subscribers (${activeQueues.length}): ${activeQueues.join(', ')}`,
    // );
  }

  /**
   * Subscribe to device push queue
   * Queue: {prefix}.cic.gas_sensor.device.push
   */
  private async subscribeToDevicePushQueue(): Promise<void> {
    const queueName: string = this.messageQueueService.getQueueName(
      'cic.gas_sensor.device.push',
    );
    await this.messageQueueService.subscribe(
      {
        queue: queueName,
        durable: true,
        enableRetry: true,
        maxRetryCount: 3,
        draftQueueSuffix: 'draft',
      },
      async (message) => {
        await this.handleDevicePushMessage(message);
      },
    );
    this.logger.log(
      `Subscribed to queue: ${queueName} with retry enabled (max retry: 3, draft queue: ${queueName}.draft)`,
    );
  }

  /**
   * Handle message from cic.gas_sensor.device.push queue
   * Step 1: Parse and validate incoming device data
   * Step 2: Convert to PushDeviceRequestDto format
   * Step 3: Call CMP API to push devices (HW-GD-001)
   *
   * Mapping from gas_meter_devices:
   * - device_id → deviceSn
   * - company_code → siteId
   * - name → deviceName
   * - alias → spaceName
   * - updated_at → pushTime
   * - object_mapping.parent_type → locationType (floor=2, else=1)
   * - object_mapping.longitude → metadata.planX
   * - object_mapping.latitude → metadata.planY
   */
  private async handleDevicePushMessage(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    this.logger.log(
      `[HANDLER CALLED] Processing device push message, content length: ${message.content.length}`,
    );
    try {
      const devices = this.parseDeviceMessage(message);

      this.logger.log(
        `[INPUT] Received ${devices.length} GasDevice(s) from queue:`,
      );
      this.logger.log(JSON.stringify(devices, null, 2));

      this.validateGasDevices(devices);
      const validatedDevices = await this.convertAndValidateDevices(devices);

      this.logger.log(
        `[PUSH] Pushing ${validatedDevices.length} device(s) to CMP API:`,
      );
      this.logger.log(JSON.stringify(validatedDevices, null, 2));

      const response = await this.cmpOAuthService.callApi(
        '/api/v1.0.0/measurementTypes/Confined_Space/devices',
        'POST',
        validatedDevices,
      );

      this.logger.log(
        `handleDevicePushMessage successfully: ${validatedDevices.length} device(s)`,
      );
      this.logger.log(`[PUSH] CMP API response: ${JSON.stringify(response)}`);
    } catch (error) {
      this.logger.error(
        `Error handleDevicePushMessage: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  /**
   * Parse device message content and normalize to array format
   */
  private parseDeviceMessage(message: {
    content: Buffer;
  }): GasDeviceWithMapping[] {
    this.logger.log(
      `[HANDLER] Received device push message, content length: ${message.content.length}`,
    );

    const messageContent = JSON.parse(message.content.toString()) as
      | GasDeviceWithMapping
      | GasDeviceWithMapping[];

    return Array.isArray(messageContent) ? messageContent : [messageContent];
  }

  /**
   * Validate GasDevice array (basic validation)
   */
  private validateGasDevices(devices: GasDeviceWithMapping[]): void {
    for (const device of devices) {
      if (!device.device_id || !device.company_code) {
        this.logger.error(
          `Invalid GasDevice: missing required fields (device_id, company_code)`,
          JSON.stringify(device),
        );
        throw new BadRequestException(
          'Invalid GasDevice: device_id and company_code are required',
        );
      }
    }

    this.logger.log(`[HANDLER] Validated ${devices.length} GasDevice(s)`);
  }

  /**
   * Convert GasDevice to PushDeviceRequestDto and validate
   */
  private async convertAndValidateDevices(
    devices: GasDeviceWithMapping[],
  ): Promise<PushDeviceRequestDto[]> {
    this.logger.log(
      `[HANDLER] Converting ${devices.length} GasDevice(s) to PushDeviceRequestDto`,
    );

    const pushDevices: PushDeviceRequestDto[] = devices.map((device) =>
      this.convertDeviceToPushDevice(device),
    );

    const validatedDevices: PushDeviceRequestDto[] = [];

    for (const pushDevice of pushDevices) {
      const deviceDto = plainToInstance(PushDeviceRequestDto, pushDevice);

      const errors = await validate(deviceDto, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });

      if (errors.length > 0) {
        const errorMessages = errors
          .map((error) => Object.values(error.constraints || {}).join(', '))
          .join('; ');
        this.logger.error(
          `Invalid converted device data: ${errorMessages}`,
          JSON.stringify(deviceDto),
        );
        throw new BadRequestException(
          `Invalid converted device data: ${errorMessages}`,
        );
      }

      validatedDevices.push(deviceDto);
    }

    this.logger.log(
      `[HANDLER] Converted and validated ${validatedDevices.length} device(s)`,
    );

    return validatedDevices;
  }

  /**
   * Convert GasDevice to PushDeviceRequestDto
   *
   * Mapping:
   * - device_id → deviceSn
   * - company_code → siteId
   * - name → deviceName
   * - alias → spaceName (use name if alias is empty)
   * - updated_at → pushTime (ISO 8601)
   * - parent_type → locationType (floor=2, else=1 for GPS)
   * - longitude → metadata.planX (when locationType=2)
   * - latitude → metadata.planY (when locationType=2)
   */
  private convertDeviceToPushDevice(
    device: GasDeviceWithMapping,
  ): PushDeviceRequestDto {
    // Determine locationType based on parent_type
    const locationType =
      device.parent_type === 'floor'
        ? LocationType.FLOOR_PLAN_POSITIONING
        : LocationType.GPS_POSITIONING;

    // Build metadata for floor plan positioning
    const metadata =
      locationType === LocationType.FLOOR_PLAN_POSITIONING
        ? {
            locationUrl: undefined, // Not available in our data
            planX:
              device.longitude !== null && device.longitude !== undefined
                ? String(device.longitude)
                : undefined,
            planY:
              device.latitude !== null && device.latitude !== undefined
                ? String(device.latitude)
                : undefined,
          }
        : undefined;

    // Get pushTime from updated_at or created_at
    const pushTime = formatTimestampWithTimezone(
      device.updated_at || device.created_at,
    );

    return {
      siteId: device.company_code,
      cicSiteId: undefined, // Not available in source data
      deviceSn: device.device_id,
      deviceName: device.name?.trim() || device.device_id,
      spaceName: device.alias?.trim() || device.name?.trim() || 'Unknown',
      pushTime: pushTime || new Date().toISOString(),
      locationType,
      metadata,
    };
  }

  // =============================================
  // MEASUREMENT PUSH METHODS (HW-GD-002)
  // =============================================

  /**
   * Subscribe to measurement push queue
   * Queue: {prefix}.cic.gas_sensor.measurement.push
   */
  private async subscribeToMeasurementPushQueue(): Promise<void> {
    const queueName: string = this.messageQueueService.getQueueName(
      'cic.gas_sensor.measurement.push',
    );
    await this.messageQueueService.subscribe(
      {
        queue: queueName,
        durable: true,
        enableRetry: true,
        maxRetryCount: 3,
        draftQueueSuffix: 'draft',
      },
      async (message) => {
        await this.handleMeasurementPushMessage(message);
      },
    );
    this.logger.log(
      `Subscribed to queue: ${queueName} with retry enabled (max retry: 3, draft queue: ${queueName}.draft)`,
    );
  }

  /**
   * Handle message from cic.gas_sensor.measurement.push queue
   * Step 1: Parse and validate incoming measurement data (gas_meter_events format)
   * Step 2: Convert each event to multiple PushMeasurementRequestDto items
   * Step 3: Call CMP API to push measurements (HW-GD-002)
   *
   * Mapping from gas_meter_events:
   * - sn → deviceSn
   * - company_code → siteId
   * - date_last_seen_utc → pushTime
   * - h2s_reading → measurement (type: h2s, unit: ppm)
   * - co_reading → measurement (type: co, unit: ppm)
   * - o2_reading → measurement (type: o2, unit: %)
   * - lel_reading → measurement (type: lel, unit: %LEL)
   * - ch4_reading → measurement (type: ch4, unit: %LEL)
   * - co2_reading → measurement (type: co2, unit: ppm)
   * - pm25_reading → measurement (type: pm25, unit: µg/m³)
   * - temperature_reading → measurement (type: temperature, unit: °C)
   * - humidity_reading → measurement (type: Humidity, unit: %)
   * - offline_reading → measurement (type: onlineStatus)
   * - latitude/longitude → measurement (type: location)
   */
  private async handleMeasurementPushMessage(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    this.logger.log(
      `[HANDLER CALLED] Processing measurement push message, content length: ${message.content.length}`,
    );
    try {
      const events = this.parseMeasurementMessage(message);

      this.logger.log(
        `[INPUT] Received ${events.length} GasMeterEvent(s) from queue:`,
      );
      this.logger.log(JSON.stringify(events, null, 2));

      this.validateGasMeterEvents(events);
      const validatedMeasurements =
        await this.convertAndValidateMeasurements(events);

      this.logger.log(
        `[PUSH] Pushing ${validatedMeasurements.length} measurement(s) to CMP API:`,
      );
      this.logger.log(JSON.stringify(validatedMeasurements, null, 2));

      const response = await this.cmpOAuthService.callApi(
        '/api/v1.0.0/measurementTypes/Confined_Space/measurements',
        'POST',
        validatedMeasurements,
      );

      this.logger.log(
        `handleMeasurementPushMessage successfully: ${validatedMeasurements.length} measurement(s)`,
      );
      this.logger.log(`[PUSH] CMP API response: ${JSON.stringify(response)}`);
    } catch (error) {
      this.logger.error(
        `Error handleMeasurementPushMessage: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  /**
   * Parse measurement message content and normalize to array format
   */
  private parseMeasurementMessage(message: {
    content: Buffer;
  }): GasMeterEvent[] {
    this.logger.log(
      `[HANDLER] Received measurement push message, content length: ${message.content.length}`,
    );

    const messageContent = JSON.parse(message.content.toString()) as
      | GasMeterEvent
      | GasMeterEvent[];

    return Array.isArray(messageContent) ? messageContent : [messageContent];
  }

  /**
   * Validate GasMeterEvent array (basic validation)
   */
  private validateGasMeterEvents(events: GasMeterEvent[]): void {
    for (const event of events) {
      if (!event.sn || !event.company_code) {
        this.logger.error(
          `Invalid GasMeterEvent: missing required fields (sn, company_code)`,
          JSON.stringify(event),
        );
        throw new BadRequestException(
          'Invalid GasMeterEvent: sn and company_code are required',
        );
      }
    }

    this.logger.log(`[HANDLER] Validated ${events.length} GasMeterEvent(s)`);
  }

  /**
   * Convert GasMeterEvent array to PushMeasurementRequestDto array and validate
   * Each event can produce multiple measurement items (one per reading type)
   */
  private async convertAndValidateMeasurements(
    events: GasMeterEvent[],
  ): Promise<PushMeasurementRequestDto[]> {
    this.logger.log(
      `[HANDLER] Converting ${events.length} GasMeterEvent(s) to PushMeasurementRequestDto`,
    );

    const pushMeasurements: PushMeasurementRequestDto[] = [];

    for (const event of events) {
      const measurements = this.convertEventToMeasurements(event);
      pushMeasurements.push(...measurements);
    }

    const validatedMeasurements: PushMeasurementRequestDto[] = [];

    for (const measurement of pushMeasurements) {
      const measurementDto = plainToInstance(
        PushMeasurementRequestDto,
        measurement,
      );

      const errors = await validate(measurementDto, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });

      if (errors.length > 0) {
        const errorMessages = errors
          .map((error) => Object.values(error.constraints || {}).join(', '))
          .join('; ');
        this.logger.error(
          `Invalid converted measurement data: ${errorMessages}`,
          JSON.stringify(measurementDto),
        );
        throw new BadRequestException(
          `Invalid converted measurement data: ${errorMessages}`,
        );
      }

      validatedMeasurements.push(measurementDto);
    }

    this.logger.log(
      `[HANDLER] Converted and validated ${validatedMeasurements.length} measurement(s)`,
    );

    return validatedMeasurements;
  }

  /**
   * Convert a single GasMeterEvent to multiple PushMeasurementRequestDto items
   * Each reading field becomes a separate measurement item
   *
   * Mapping:
   * - sn → deviceSn
   * - company_code → siteId
   * - date_last_seen_utc → pushTime
   * - *_reading fields → individual measurement items
   */
  private convertEventToMeasurements(
    event: GasMeterEvent,
  ): PushMeasurementRequestDto[] {
    const pushTime = formatTimestampWithTimezone(event.date_last_seen_utc);
    const measurements: PushMeasurementRequestDto[] = [];

    // Process each reading field defined in MEASUREMENT_FIELD_MAP
    for (const [fieldName, config] of Object.entries(MEASUREMENT_FIELD_MAP)) {
      const value = (event as unknown as Record<string, number | null>)[
        fieldName
      ];

      // Skip null/undefined values
      if (value === null || value === undefined) {
        continue;
      }

      measurements.push({
        siteId: event.company_code,
        cicSiteId: undefined, // Not available in source data
        deviceSn: event.sn,
        pushTime: pushTime || new Date().toISOString(),
        measurement: {
          type: config.type,
          dataType: config.dataType,
          value: String(value),
          unit: config.unit,
        },
      });
    }

    // Add onlineStatus measurement based on offline_reading
    if (event.offline_reading !== null && event.offline_reading !== undefined) {
      const isOnline = Number(event.offline_reading) === 0;
      measurements.push({
        siteId: event.company_code,
        cicSiteId: undefined,
        deviceSn: event.sn,
        pushTime: pushTime || new Date().toISOString(),
        measurement: {
          type: PushMeasurementType.ONLINE_STATUS,
          dataType: PushMeasurementDataType.STRING,
          value: isOnline ? 'yes' : 'no',
          unit: '',
        },
      });
    }

    // Add location measurement if latitude and longitude are available
    if (
      event.latitude !== null &&
      event.latitude !== undefined &&
      event.longitude !== null &&
      event.longitude !== undefined &&
      (event.latitude !== 0 || event.longitude !== 0)
    ) {
      measurements.push({
        siteId: event.company_code,
        cicSiteId: undefined,
        deviceSn: event.sn,
        pushTime: pushTime || new Date().toISOString(),
        measurement: {
          type: PushMeasurementType.LOCATION,
          dataType: PushMeasurementDataType.STRING,
          value: `${event.longitude},${event.latitude}`,
          unit: '°',
        },
      });
    }

    return measurements;
  }

  // =============================================
  // ALERT PUSH METHODS (HW-GD-003)
  // =============================================

  /**
   * Subscribe to alert push queue
   * Queue: {prefix}.cic.gas_sensor.alert.push
   */
  private async subscribeToAlertPushQueue(): Promise<void> {
    const queueName: string = this.messageQueueService.getQueueName(
      'cic.gas_sensor.alert.push',
    );
    await this.messageQueueService.subscribe(
      {
        queue: queueName,
        durable: true,
        enableRetry: true,
        maxRetryCount: 3,
        draftQueueSuffix: 'draft',
      },
      async (message) => {
        await this.handleAlertPushMessage(message);
      },
    );
    this.logger.log(
      `Subscribed to queue: ${queueName} with retry enabled (max retry: 3, draft queue: ${queueName}.draft)`,
    );
  }

  /**
   * Handle message from cic.gas_sensor.alert.push queue
   * Step 1: Parse and validate incoming alert data (gas_meter_alert_events format)
   * Step 2: Query ClickHouse to join with gas_meter_events to get device info
   * Step 3: Convert to PushAlertRequestDto format
   * Step 4: Call CMP API to push alerts (HW-GD-003)
   *
   * Mapping from gas_meter_alert_events + gas_meter_events:
   * - alert.company_code → siteId
   * - event.sn → deviceSn
   * - event.sn → deviceName (use SN as name if not available)
   * - event.date_last_seen_utc → pushTime
   * - alert.id → alertId
   * - alert.level → alertLevel (1→Major, >=2→Critical, else→Notification)
   * - alert.messages → alertType (parse "['h2s']" to get type)
   * - alertType → alertMessage (generated multilingual)
   * - alert.created_at → alertTime
   * - event.*_reading → alertNum (based on message type)
   * - alert.break_rule_operator + break_rule_value → thresholdMax/thresholdMin
   */
  private async handleAlertPushMessage(message: {
    content: Buffer;
    fields: Record<string, unknown>;
    properties: Record<string, unknown>;
  }): Promise<void> {
    this.logger.log(
      `[HANDLER CALLED] Processing alert push message, content length: ${message.content.length}`,
    );
    try {
      const alertEvents = this.parseAlertMessage(message);

      this.logger.log(
        `[INPUT] Received ${alertEvents.length} GasMeterAlertEvent(s) from queue:`,
      );
      this.logger.log(JSON.stringify(alertEvents, null, 2));

      this.validateGasMeterAlertEvents(alertEvents);

      // Fetch related event data from ClickHouse
      const alertsWithEventData =
        await this.fetchAlertEventsWithDeviceInfo(alertEvents);

      const validatedAlerts =
        await this.convertAndValidateAlerts(alertsWithEventData);

      this.logger.log(
        `[PUSH] Pushing ${validatedAlerts.length} alert(s) to CMP API:`,
      );
      this.logger.log(JSON.stringify(validatedAlerts, null, 2));

      const response = await this.cmpOAuthService.callApi(
        '/api/v1.0.0/measurementTypes/Confined_Space/alerts',
        'POST',
        validatedAlerts,
      );

      this.logger.log(
        `handleAlertPushMessage successfully: ${validatedAlerts.length} alert(s)`,
      );
      this.logger.log(`[PUSH] CMP API response: ${JSON.stringify(response)}`);
    } catch (error) {
      this.logger.error(
        `Error handleAlertPushMessage: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  /**
   * Parse alert message content and normalize to array format
   */
  private parseAlertMessage(message: {
    content: Buffer;
  }): GasMeterAlertEvent[] {
    this.logger.log(
      `[HANDLER] Received alert push message, content length: ${message.content.length}`,
    );

    const messageContent = JSON.parse(message.content.toString()) as
      | GasMeterAlertEvent
      | GasMeterAlertEvent[];

    return Array.isArray(messageContent) ? messageContent : [messageContent];
  }

  /**
   * Validate GasMeterAlertEvent array (basic validation)
   */
  private validateGasMeterAlertEvents(alertEvents: GasMeterAlertEvent[]): void {
    for (const alert of alertEvents) {
      if (!alert.id || !alert.company_code) {
        this.logger.error(
          `Invalid GasMeterAlertEvent: missing required fields (id, company_code)`,
          JSON.stringify(alert),
        );
        throw new BadRequestException(
          'Invalid GasMeterAlertEvent: id and company_code are required',
        );
      }
    }

    this.logger.log(
      `[HANDLER] Validated ${alertEvents.length} GasMeterAlertEvent(s)`,
    );
  }

  /**
   * Fetch related gas_meter_events data for each alert by joining on event_id
   */
  private async fetchAlertEventsWithDeviceInfo(
    alertEvents: GasMeterAlertEvent[],
  ): Promise<GasMeterAlertEventWithDevice[]> {
    const eventIds = alertEvents
      .map((alert) => alert.event_id)
      .filter((id): id is string => id !== null && id !== undefined);

    if (eventIds.length === 0) {
      this.logger.warn('No event_ids found in alert events');
      // Return alerts without event data
      return alertEvents.map((alert) => ({
        ...alert,
        sn: '',
        date_last_seen_utc: alert.created_at || new Date().toISOString(),
        h2s_reading: null,
        co_reading: null,
        o2_reading: null,
        lel_reading: null,
        ch4_reading: null,
        co2_reading: null,
        pm25_reading: null,
        temperature_reading: null,
        ch2o_reading: 0,
        humidity_reading: 0,
        so2_reading: null,
        latitude: 0,
        longitude: 0,
        offline_reading: 0,
        source: '',
        lel_m_reading: null,
      }));
    }

    // Query ClickHouse to get event data
    const eventIdPlaceholders = eventIds
      .map((_, i) => `{id${i}:String}`)
      .join(',');
    const query = `
      SELECT *
      FROM ${this.tableName}
      WHERE id IN (${eventIdPlaceholders})
    `;

    const params: Record<string, string> = {};
    eventIds.forEach((id, i) => {
      params[`id${i}`] = id;
    });

    const events = await this.clickhouseService.query<GasMeterEvent>(
      query,
      params,
    );

    // Create a map of event_id to event data
    const eventMap = new Map<string, GasMeterEvent>();
    for (const event of events) {
      eventMap.set(event.id, event);
    }

    // Merge alert events with their corresponding event data
    return alertEvents.map((alert) => {
      const event = alert.event_id ? eventMap.get(alert.event_id) : undefined;
      if (event) {
        return {
          ...alert,
          ...event,
        };
      }
      // Return alert with empty event data if no match
      return {
        ...alert,
        sn: '',
        date_last_seen_utc: alert.created_at || new Date().toISOString(),
        h2s_reading: null,
        co_reading: null,
        o2_reading: null,
        lel_reading: null,
        ch4_reading: null,
        co2_reading: null,
        pm25_reading: null,
        temperature_reading: null,
        ch2o_reading: 0,
        humidity_reading: 0,
        so2_reading: null,
        latitude: 0,
        longitude: 0,
        offline_reading: 0,
        source: '',
        lel_m_reading: null,
      };
    });
  }

  /**
   * Convert alert events to PushAlertRequestDto array and validate
   */
  private async convertAndValidateAlerts(
    alertEvents: GasMeterAlertEventWithDevice[],
  ): Promise<PushAlertRequestDto[]> {
    this.logger.log(
      `[HANDLER] Converting ${alertEvents.length} alert event(s) to PushAlertRequestDto`,
    );

    const pushAlerts: PushAlertRequestDto[] = alertEvents.map((alertEvent) =>
      this.convertAlertEventToPushAlert(alertEvent),
    );

    const validatedAlerts: PushAlertRequestDto[] = [];

    for (const alert of pushAlerts) {
      const alertDto = plainToInstance(PushAlertRequestDto, alert);

      const errors = await validate(alertDto, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });

      if (errors.length > 0) {
        const errorMessages = errors
          .map((error) => Object.values(error.constraints || {}).join(', '))
          .join('; ');
        this.logger.error(
          `Invalid converted alert data: ${errorMessages}`,
          JSON.stringify(alertDto),
        );
        throw new BadRequestException(
          `Invalid converted alert data: ${errorMessages}`,
        );
      }

      validatedAlerts.push(alertDto);
    }

    this.logger.log(
      `[HANDLER] Converted and validated ${validatedAlerts.length} alert(s)`,
    );

    return validatedAlerts;
  }

  /**
   * Convert a single GasMeterAlertEventWithDevice to PushAlertRequestDto
   *
   * Mapping:
   * - company_code → siteId
   * - sn → deviceSn
   * - sn → deviceName (use SN if no device name available)
   * - date_last_seen_utc → pushTime
   * - id → alertId
   * - level → alertLevel (mapped)
   * - messages → alertType (parsed)
   * - alertType → alertMessage (generated)
   * - created_at → alertTime
   * - *_reading → alertNum (based on message type)
   * - break_rule_operator/value → thresholdMax/thresholdMin
   */
  private convertAlertEventToPushAlert(
    alertEvent: GasMeterAlertEventWithDevice,
  ): PushAlertRequestDto {
    const pushTime = formatTimestampWithTimezone(alertEvent.date_last_seen_utc);
    const alertTime = formatTimestampWithTimezone(alertEvent.created_at);

    // Parse messages to get alert type
    const alertType = this.parseMessagesToAlertType(alertEvent.messages);

    // Map alert level
    const alertLevel = this.mapPushAlertLevel(alertEvent.level);

    // Get alert message based on type
    const alertMessage =
      ALERT_TYPE_TO_MESSAGE[alertType] ||
      ALERT_TYPE_TO_MESSAGE[PushAlertType.OTHERS];

    // Get alert num (reading value) based on alert type
    const alertNum = this.getAlertNumFromEventForPush(alertEvent, alertType);

    // Get thresholds based on break_rule_operator
    const { thresholdMax, thresholdMin } = this.getThresholdsForPush(
      alertEvent.break_rule_operator,
      alertEvent.break_rule_value,
    );

    return {
      siteId: alertEvent.company_code || '',
      cicSiteId: undefined, // Not available in source data
      deviceSn: alertEvent.sn || '',
      deviceName: alertEvent.sn || 'Unknown Device',
      pushTime: pushTime || new Date().toISOString(),
      alertId: alertEvent.id,
      alertLevel,
      alertType,
      alertMessage,
      alertTime: alertTime || new Date().toISOString(),
      alertNum,
      thresholdMax,
      thresholdMin,
      metadata: undefined, // notifyRecipient not available in source data
    };
  }

  /**
   * Parse messages field (e.g., "['h2s']") to get alert type
   */
  private parseMessagesToAlertType(
    messages: string | string[] | null,
  ): PushAlertType {
    if (!messages) {
      return PushAlertType.OTHERS;
    }

    let messageArray: string[];

    if (typeof messages === 'string') {
      // Parse string like "['h2s']" or "['pm25']"
      try {
        // Replace single quotes with double quotes for valid JSON
        const jsonStr = messages.replaceAll("'", '"');
        const parsed = JSON.parse(jsonStr) as string[];
        messageArray = Array.isArray(parsed) ? parsed : [messages];
      } catch {
        messageArray = [messages];
      }
    } else {
      messageArray = messages;
    }

    if (messageArray.length === 0) {
      return PushAlertType.OTHERS;
    }

    const firstMessage = messageArray[0].toLowerCase().trim();
    return MESSAGE_TO_ALERT_TYPE[firstMessage] || PushAlertType.OTHERS;
  }

  /**
   * Map source alert level to PushAlertLevel
   *
   * Source system levels:
   * - Level 1: Standard alert → CIC Level 1 (Major)
   * - Level >= 2: Urgent → CIC Level 2 (Critical)
   * - Level 0 or invalid → CIC Level 0 (Notification)
   */
  private mapPushAlertLevel(sourceLevel: string | null): PushAlertLevel {
    const level = Number.parseInt(sourceLevel || '0', 10);
    if (level >= 2) {
      return PushAlertLevel.CRITICAL;
    }
    if (level === 1) {
      return PushAlertLevel.MAJOR;
    }
    return PushAlertLevel.NOTIFICATION;
  }

  /**
   * Get alert num (reading value) from event based on alert type
   */
  private getAlertNumFromEventForPush(
    event: GasMeterAlertEventWithDevice,
    alertType: PushAlertType,
  ): number {
    const fieldName = ALERT_TYPE_TO_READING_FIELD[alertType];
    if (!fieldName) {
      return 0;
    }

    const value = (event as unknown as Record<string, number | null>)[
      fieldName
    ];
    return value ?? 0;
  }

  /**
   * Get thresholdMax and thresholdMin based on break_rule_operator
   */
  private getThresholdsForPush(
    operator: string | null,
    value: number | null = 0,
  ): { thresholdMax: number; thresholdMin: number } {
    const thresholdValue = value ?? 0;

    if (operator === 'greaterThan') {
      return {
        thresholdMax: thresholdValue,
        thresholdMin: 0,
      };
    }

    if (operator === 'lessThan') {
      return {
        thresholdMax: Number.MAX_SAFE_INTEGER,
        thresholdMin: thresholdValue,
      };
    }

    // Default: use value as max
    return {
      thresholdMax: thresholdValue,
      thresholdMin: 0,
    };
  }

  // =============================================
  // QUERY METHODS
  // =============================================

  /**
   * Find all gas sensor devices with pagination
   * Includes object_mapping relation for location data
   */
  async findAllPaginated(
    options: FindDevicesOptions,
  ): Promise<PaginationResult<GasSensor>> {
    const { pageNum = 1, pageSize = 10, siteId, cicSiteId } = options;

    // Validate: either siteId or cicSiteId is required
    if (!siteId && !cicSiteId) {
      throw new BadRequestException('Either siteId or cicSiteId is required');
    }

    const additionalWhere: WhereOptions = {};

    if (siteId) {
      additionalWhere.company_code = siteId;
    }

    // Note: cicSiteId filtering would require additional logic
    // depending on how cicSiteId is stored/mapped in your database

    return this.paginateWithIncludes({
      pageNum,
      pageSize,
      additionalWhere,
    });
  }

  /**
   * Custom pagination method that includes ObjectMapping relation
   */
  private async paginateWithIncludes(options: {
    pageNum: number;
    pageSize: number;
    additionalWhere?: WhereOptions;
  }): Promise<PaginationResult<GasSensor>> {
    const { pageNum, pageSize, additionalWhere } = options;
    const offset = (pageNum - 1) * pageSize;
    const limit = pageSize;

    const { rows: records, count: totalCount } =
      await this.gasSensorRepository.findAndCountAll({
        where: additionalWhere,
        limit,
        offset,
        order: [['created_at', 'DESC']],
        include: [
          {
            model: ObjectMapping,
            as: 'object_mapping',
            required: false,
          },
        ],
      });

    return {
      list: records,
      totalCount,
      pageSize,
      pageNum,
    };
  }

  /**
   * Find a single gas sensor device by ID
   */
  async findOne(deviceId: string): Promise<GasSensor> {
    const record = await this.gasSensorRepository.findByPk(deviceId, {
      include: [
        {
          model: ObjectMapping,
          as: 'object_mapping',
          required: false,
        },
      ],
    });

    if (!record) {
      this.logger.warn(`Gas sensor device with ID ${deviceId} not found`);
      throw new NotFoundException(
        `Gas sensor device with ID ${deviceId} not found`,
      );
    }

    return record;
  }

  /**
   * Find all measurements with pagination and filters
   * Query from ClickHouse gas_meter_events table
   *
   * Mapping from ClickHouse to CIC API:
   * - company_code → siteId
   * - sn → deviceSn
   * - date_last_seen_utc → pushTime (ISO 8601)
   * - *_reading fields → measurement object
   */
  async findAllMeasurements(
    options: FindMeasurementsOptions,
  ): Promise<PaginationResponseDto<MeasurementResponseItemDto>> {
    const {
      pageNum = 1,
      pageSize = 10,
      startTime,
      endTime,
      siteId,
      cicSiteId,
      deviceSn,
    } = options;

    // Validate: either siteId or cicSiteId is required
    if (!siteId && !cicSiteId) {
      throw new BadRequestException('Either siteId or cicSiteId is required');
    }

    const offset = (pageNum - 1) * pageSize;
    const whereConditions: string[] = [];

    // Build WHERE conditions
    if (siteId) {
      whereConditions.push(`company_code = {siteId:String}`);
    }

    if (deviceSn) {
      whereConditions.push(`sn = {deviceSn:String}`);
    }

    if (startTime) {
      whereConditions.push(`date_last_seen_utc >= {startTime:DateTime}`);
    }

    if (endTime) {
      whereConditions.push(`date_last_seen_utc <= {endTime:DateTime}`);
    }

    const whereClause =
      whereConditions.length > 0
        ? `WHERE ${whereConditions.join(' AND ')}`
        : '';

    // Build params
    const params: Record<string, unknown> = {};
    if (siteId) params.siteId = siteId;
    if (deviceSn) params.deviceSn = deviceSn;
    if (startTime) {
      params.startTime =
        this.clickHouseDateTimeService.convertToClickHouseDateTime(startTime);
    }
    if (endTime) {
      params.endTime =
        this.clickHouseDateTimeService.convertToClickHouseDateTime(endTime);
    }

    // Count query
    const countQuery = `SELECT count() as total FROM ${this.tableName} ${whereClause}`;
    const countResult = await this.clickhouseService.query<{ total: number }>(
      countQuery,
      params,
    );
    const totalCount = countResult[0]?.total || 0;

    // Data query
    const dataQuery = `
      SELECT * FROM ${this.tableName}
      ${whereClause}
      ORDER BY date_last_seen_utc DESC
      LIMIT {limit:UInt64} OFFSET {offset:UInt64}
    `;

    params.limit = pageSize;
    params.offset = offset;

    const events = await this.clickhouseService.query<GasMeterEvent>(
      dataQuery,
      params,
    );

    // Map events to response format (flatten measurements)
    const list = this.mapEventsToMeasurementResponses(events);

    return {
      list,
      totalCount: Number(totalCount),
      pageNum,
      pageSize,
    };
  }

  /**
   * Map GasMeterEvent array to MeasurementResponseItemDto array
   * Each event is mapped to multiple response items (one per measurement type)
   *
   * Mapping:
   * - company_code → siteId
   * - sn → deviceSn
   * - date_last_seen_utc → pushTime
   * - h2s_reading → measurement.type = "h2s"
   * - co_reading → measurement.type = "co"
   * - o2_reading → measurement.type = "o2"
   * - lel_reading → measurement.type = "lel"
   * - ch4_reading → measurement.type = "ch4"
   * - co2_reading → measurement.type = "co2"
   * - pm25_reading → measurement.type = "pm25"
   * - temperature_reading → measurement.type = "temperature"
   * - humidity_reading → measurement.type = "Humidity"
   * - offline_reading → measurement.type = "onlineStatus" (0 = "yes", >0 = "no")
   */
  private mapEventsToMeasurementResponses(
    events: GasMeterEvent[],
  ): MeasurementResponseItemDto[] {
    const results: MeasurementResponseItemDto[] = [];

    for (const event of events) {
      const measurements = this.buildMeasurementsFromEvent(event);

      for (const measurement of measurements) {
        results.push({
          siteId: event.company_code, // company_code → siteId
          cicSiteId: null, // Not available in current data
          deviceSn: event.sn, // sn → deviceSn
          pushTime: formatTimestampWithTimezone(event.date_last_seen_utc), // date_last_seen_utc → pushTime
          measurement,
        });
      }
    }

    return results;
  }

  /**
   * Build measurements array from a single GasMeterEvent
   * Only includes measurements with non-null values
   *
   * Field mapping:
   * - h2s_reading → type: "h2s", unit: "ppm"
   * - co_reading → type: "co", unit: "ppm"
   * - o2_reading → type: "o2", unit: "%"
   * - lel_reading → type: "lel", unit: "%LEL"
   * - ch4_reading → type: "ch4", unit: "%LEL"
   * - co2_reading → type: "co2", unit: "ppm"
   * - pm25_reading → type: "pm25", unit: "µg/m³"
   * - temperature_reading → type: "temperature", unit: "°C"
   * - humidity_reading → type: "Humidity", unit: "%"
   * - offline_reading → type: "onlineStatus", value: "yes"/"no"
   */
  private buildMeasurementsFromEvent(event: GasMeterEvent): MeasurementDto[] {
    const measurements: MeasurementDto[] = [];

    // h2s_reading → h2s
    this.addMeasurementIfExists(
      measurements,
      event.h2s_reading,
      MeasurementType.H2S,
    );

    // co_reading → co
    this.addMeasurementIfExists(
      measurements,
      event.co_reading,
      MeasurementType.CO,
    );

    // o2_reading → o2
    this.addMeasurementIfExists(
      measurements,
      event.o2_reading,
      MeasurementType.O2,
    );

    // lel_reading → lel
    this.addMeasurementIfExists(
      measurements,
      event.lel_reading,
      MeasurementType.LEL,
    );

    // ch4_reading → ch4
    this.addMeasurementIfExists(
      measurements,
      event.ch4_reading,
      MeasurementType.CH4,
    );

    // co2_reading → co2
    this.addMeasurementIfExists(
      measurements,
      event.co2_reading,
      MeasurementType.CO2,
    );

    // pm25_reading → pm25
    this.addMeasurementIfExists(
      measurements,
      event.pm25_reading,
      MeasurementType.PM25,
    );

    // temperature_reading → temperature
    this.addMeasurementIfExists(
      measurements,
      event.temperature_reading,
      MeasurementType.TEMPERATURE,
    );

    // humidity_reading → Humidity
    this.addMeasurementIfExists(
      measurements,
      event.humidity_reading,
      MeasurementType.HUMIDITY,
    );

    // offline_reading → onlineStatus
    // Mapping: 0 = "yes" (online), >0 = "no" (offline)
    measurements.push({
      type: MeasurementType.ONLINE_STATUS,
      dataType: MeasurementDataType.STRING,
      value: event.offline_reading === 0 ? 'yes' : 'no',
      unit: MEASUREMENT_UNITS[MeasurementType.ONLINE_STATUS],
    });

    return measurements;
  }

  /**
   * Add measurement to array if value exists and is not null
   */
  private addMeasurementIfExists(
    measurements: MeasurementDto[],
    value: number | null | undefined,
    type: MeasurementType,
  ): void {
    if (value !== null && value !== undefined) {
      measurements.push({
        type,
        dataType: MeasurementDataType.NUMBER,
        value: String(value),
        unit: MEASUREMENT_UNITS[type],
      });
    }
  }

  /**
   * Find all alerts with pagination and filters
   * Query from ClickHouse gas_meter_alert_events table joined with gas_meter_events
   *
   * Mapping from ClickHouse to CIC API:
   * - alert.id → alertId
   * - alert.company_code → siteId
   * - alert.messages → alertType (parsed)
   * - alert.level → alertLevel
   * - alert.created_at → alertTime
   * - alert.break_rule_operator + break_rule_value → thresholdMax/thresholdMin
   * - event.sn → deviceSn
   * - event.date_last_seen_utc → pushTime
   * - event.*_reading → alertNum (based on message type)
   */
  async findAllAlerts(
    options: FindAlertsOptions,
  ): Promise<PaginationResponseDto<AlertResponseItemDto>> {
    const {
      pageNum = 1,
      pageSize = 10,
      startTime,
      endTime,
      siteId,
      cicSiteId,
      deviceSn,
      alertType,
    } = options;

    // Validate: either siteId or cicSiteId is required
    if (!siteId && !cicSiteId) {
      throw new BadRequestException('Either siteId or cicSiteId is required');
    }

    const offset = (pageNum - 1) * pageSize;
    const whereConditions: string[] = [];
    const params: Record<string, unknown> = {};

    // Build WHERE conditions
    if (siteId) {
      whereConditions.push(`a.company_code = {siteId:String}`);
      params.siteId = siteId;
    }

    if (deviceSn) {
      whereConditions.push(`e.sn = {deviceSn:String}`);
      params.deviceSn = deviceSn;
    }

    if (startTime) {
      whereConditions.push(`a.created_at >= {startTime:DateTime}`);
      params.startTime =
        this.clickHouseDateTimeService.convertToClickHouseDateTime(startTime);
    }

    if (endTime) {
      whereConditions.push(`a.created_at <= {endTime:DateTime}`);
      params.endTime =
        this.clickHouseDateTimeService.convertToClickHouseDateTime(endTime);
    }

    // Filter by alertType (need to filter by messages content)
    if (alertType) {
      const messageFilters = this.getMessageFiltersForAlertType(alertType);
      if (messageFilters.length > 0) {
        const orConditions = messageFilters.map(
          (_, index) => `has(a.messages, {messageFilter${index}:String})`,
        );
        whereConditions.push(`(${orConditions.join(' OR ')})`);
        messageFilters.forEach((filter, index) => {
          params[`messageFilter${index}`] = filter;
        });
      }
    }

    const whereClause =
      whereConditions.length > 0
        ? `WHERE ${whereConditions.join(' AND ')}`
        : '';

    // Count query
    const countQuery = `
      SELECT count() as total
      FROM ${this.alertTableName} AS a
      INNER JOIN ${this.tableName} AS e ON a.event_id = e.id
      ${whereClause}
    `;
    const countResult = await this.clickhouseService.query<{ total: number }>(
      countQuery,
      params,
    );
    const totalCount = countResult[0]?.total || 0;

    // Data query - join alert events with meter events
    const dataQuery = `
      SELECT 
        a.id,
        a.event_id,
        a.messages,
        a.company_code,
        a.created_at,
        a.updated_at,
        a.break_rule_operator,
        a.break_rule_value,
        a.level,
        a.source,
        e.sn,
        e.date_last_seen_utc,
        e.h2s_reading,
        e.co_reading,
        e.o2_reading,
        e.lel_reading,
        e.ch4_reading,
        e.co2_reading,
        e.pm25_reading,
        e.temperature_reading,
        e.humidity_reading,
        e.ch2o_reading
      FROM ${this.alertTableName} AS a
      INNER JOIN ${this.tableName} AS e ON a.event_id = e.id
      ${whereClause}
      ORDER BY a.created_at DESC
      LIMIT {limit:UInt64} OFFSET {offset:UInt64}
    `;

    params.limit = pageSize;
    params.offset = offset;

    const results =
      await this.clickhouseService.query<GasMeterAlertEventWithDevice>(
        dataQuery,
        params,
      );

    // Map to response format
    const list = results.map((row) => this.mapAlertToResponse(row));

    return {
      list,
      totalCount: Number(totalCount),
      pageNum,
      pageSize,
    };
  }

  /**
   * Get message filter values for a given alertType
   * Used to filter alerts by type in ClickHouse query
   */
  private getMessageFiltersForAlertType(alertType: string): string[] {
    const typeToMessages: Record<string, string[]> = {
      [AlertType.HUMIDITY]: ['humidity'],
      [AlertType.TEMPERATURE]: ['temperature'],
      [AlertType.CO]: ['co'],
      [AlertType.CO2]: ['co2'],
      [AlertType.O2]: ['o2'],
      [AlertType.HCHO]: ['ch2o', 'hcho'],
      [AlertType.TVOC]: ['tvoc'],
      [AlertType.PM25]: ['pm25', 'pm2'],
      [AlertType.PM10]: ['pm10'],
      [AlertType.H2C]: ['h2c', 'h2s'],
      [AlertType.CH4]: ['ch4'],
      [AlertType.WIND_SPEED]: ['windspeed', 'wind_speed'],
      [AlertType.LEL]: ['lel'],
      [AlertType.ILLUMINANCE]: ['illuminance'],
    };
    return typeToMessages[alertType] || [];
  }

  /**
   * Map alert event with device info to AlertResponseItemDto
   *
   * Mapping:
   * - alert.id → alertId
   * - alert.company_code → siteId
   * - event.sn → deviceSn
   * - event.date_last_seen_utc → pushTime
   * - alert.level → alertLevel (string to int)
   * - alert.messages → alertType (parsed from ['pm25'] etc.)
   * - alertType → alertMessage (multi-language)
   * - alert.created_at → alertTime
   * - event.*_reading → alertNum (based on message type)
   * - alert.break_rule_operator + break_rule_value → thresholdMax/thresholdMin
   */
  private mapAlertToResponse(
    row: GasMeterAlertEventWithDevice,
  ): AlertResponseItemDto {
    // Parse messages to get alert type
    const messages = parseAlertMessages(row.messages);
    const alertType = getAlertTypeFromMessages(messages);
    const alertMessage = getAlertMessage(alertType);

    // Get alertNum from the appropriate reading field
    const alertNum = this.getAlertNumFromEvent(row, messages);

    // Determine thresholdMax/thresholdMin based on break_rule_operator
    const { thresholdMax, thresholdMin } = this.getThresholdsFromOperator(
      row.break_rule_operator,
      row.break_rule_value,
    );

    // Map alert level from source to CIC format
    const alertLevel = this.mapAlertLevel(row.level);

    return {
      siteId: row.company_code || '', // alert.company_code → siteId
      cicSiteId: null, // Not available
      deviceSn: row.sn || '', // event.sn → deviceSn
      deviceName: null, // Not available
      pushTime: formatTimestampWithTimezone(row.date_last_seen_utc), // event.date_last_seen_utc → pushTime
      alertId: row.id, // alert.id → alertId
      alertLevel, // Mapped from source level to CIC alertLevel
      alertType, // alert.messages → alertType
      alertMessage, // Generated from alertType
      alertTime: formatTimestampWithTimezone(row.created_at), // alert.created_at → alertTime
      alertNum, // event.*_reading → alertNum
      thresholdMax, // alert.break_rule_value (if greaterThan)
      thresholdMin, // alert.break_rule_value (if lessThan)
      metadata: null, // Not available
    };
  }

  /**
   * Get alertNum value from event based on message type
   *
   * Mapping:
   * - messages contains 'humidity' → humidity_reading
   * - messages contains 'temperature' → temperature_reading
   * - messages contains 'co' → co_reading
   * - messages contains 'co2' → co2_reading
   * - messages contains 'o2' → o2_reading
   * - messages contains 'pm25' → pm25_reading
   * - messages contains 'h2s' → h2s_reading
   * - messages contains 'ch4' → ch4_reading
   * - messages contains 'ch2o' → ch2o_reading
   * - messages contains 'lel' → lel_reading
   */
  private getAlertNumFromEvent(
    row: GasMeterAlertEventWithDevice,
    messages: string[],
  ): number | null {
    if (messages.length === 0) {
      return null;
    }

    const firstMessage = messages[0].toLowerCase();
    const fieldName = MESSAGE_TO_READING_FIELD[firstMessage];

    if (!fieldName) {
      return null;
    }

    // Access the reading field dynamically
    const value = (row as unknown as Record<string, unknown>)[fieldName];
    if (value === null || value === undefined) {
      return null;
    }

    return typeof value === 'number' ? value : Number(value);
  }

  /**
   * Determine thresholdMax and thresholdMin from operator and value
   *
   * Mapping:
   * - break_rule_operator = "greaterThan" or ">" → thresholdMax = break_rule_value
   * - break_rule_operator = "lessThan" or "<" → thresholdMin = break_rule_value
   */
  private getThresholdsFromOperator(
    operator: string | null,
    value: number | null,
  ): { thresholdMax: number | null; thresholdMin: number | null } {
    if (!operator || value === null) {
      return { thresholdMax: null, thresholdMin: null };
    }

    const normalizedOperator = operator.toLowerCase();

    if (
      normalizedOperator === 'greaterthan' ||
      normalizedOperator === '>' ||
      normalizedOperator === 'gte' ||
      normalizedOperator === '>='
    ) {
      return { thresholdMax: value, thresholdMin: null };
    }

    if (
      normalizedOperator === 'lessthan' ||
      normalizedOperator === '<' ||
      normalizedOperator === 'lte' ||
      normalizedOperator === '<='
    ) {
      return { thresholdMax: null, thresholdMin: value };
    }

    return { thresholdMax: null, thresholdMin: null };
  }

  /**
   * Map source alert level to CIC alertLevel
   *
   * Source system levels:
   * - Level 1 (default): Standard alert - cảnh báo thông thường
   * - Level >= 2: Urgent Level 2 - emergency procedures, evacuate workers
   *
   * CIC API levels:
   * - 0: Notification
   * - 1: Major
   * - 2: Critical
   *
   * Mapping:
   * - Source Level 1 → CIC Level 1 (Major) - standard alert
   * - Source Level >= 2 → CIC Level 2 (Critical) - urgent/emergency
   * - Source Level 0 or invalid → CIC Level 0 (Notification)
   */
  private mapAlertLevel(sourceLevel: string): number {
    const level = Number.parseInt(sourceLevel, 10);

    if (Number.isNaN(level) || level <= 0) {
      return 0; // Notification
    }

    if (level === 1) {
      return 1; // Major - standard alert
    }

    // Level >= 2: Urgent/Emergency
    return 2; // Critical
  }
}
