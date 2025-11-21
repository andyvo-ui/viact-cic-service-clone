import {
  Injectable,
  NotFoundException,
  Logger,
  BadRequestException,
  OnModuleInit,
  Inject,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { FindOptions, WhereOptions } from 'sequelize';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { SmartWatch } from '../entities/smart_watch.entity';
import {
  PaginationService,
  PaginationResult,
} from '../../../common/services/pagination.service';
import { PaginationResponseDto } from '../../../common/dto/pagination-response.dto';
import { ClickHouseService } from '../../clickhouse/clickhouse.service';
import { ClickHouseDateTimeService } from '../../../common/services/clickhouse-datetime.service';
import { SmartWatchEvent } from '../entities/smart-watch-event.interface';
import { SmartWatchAlertEvent } from '../entities/smart-watch-alert-event.interface';
import { MeasurementItem } from '../entities/measurement-item.interface';
import { AlertItem } from '../entities/alert-item.interface';
import { MeasurementDto, MetadataDto } from '../dto/measurement-response.dto';
import { AlertMessageDto } from '../dto/alert-response.dto';
import {
  mapEventTypeToAlertType,
  parseEventTypes,
  AlertType,
  EventType,
} from '../constants/alert-type.constant';
import {
  ALERT_MESSAGE_MAP,
  DEFAULT_ALERT_MESSAGE,
} from '../constants/alert-message.constant';
import type { IMessageQueueService } from '../../../common/interfaces/message-queue.interface';
import { CmpVendorApiService } from './cmp-vendor-api.service';
import {
  PushMeasurementRequestDto,
  PushMeasurementItemDto,
  PushMeasurementMetadataDto,
  PushMeasurementType,
  PushDataType,
} from '../dto/push-measurement-request.dto';
import {
  PushAlertRequestDto,
  PushAlertType,
  PushAlertLevel,
  PushAlertMessageDto,
} from '../dto/push-alert-request.dto';

export interface FindDevicesOptions {
  pageNum?: number;
  pageSize?: number;
  startTime?: string;
  endTime?: string;
  siteId?: string;
  cicSiteId?: number;
  phone?: string;
  deviceSn?: string;
}

@Injectable()
export class SmartWatchesService implements OnModuleInit {
  private readonly logger = new Logger(SmartWatchesService.name);
  private readonly tableName = 'iot_raw_data.smart_watch_events';
  private readonly alertTableName = 'iot_raw_data.smart_watch_alert_events';

  constructor(
    @InjectModel(SmartWatch)
    private readonly smartWatchRepository: typeof SmartWatch,
    private readonly paginationService: PaginationService,
    private readonly clickhouseService: ClickHouseService,
    private readonly clickHouseDateTimeService: ClickHouseDateTimeService,
    @Inject('IMessageQueueService')
    private readonly messageQueueService: IMessageQueueService,
    private readonly cmpVendorApiService: CmpVendorApiService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.subscribeToMeasurementQueue();
    await this.subscribeToAlertQueue();

    const activeQueues = this.messageQueueService.getSubscribers();
    this.logger.log(
      `Active message queue subscribers (${activeQueues.length}): ${activeQueues.join(', ')}`,
    );
  }

  /**
   * Subscribe to measurement push queue
   */
  private async subscribeToMeasurementQueue(): Promise<void> {
    const queueName: string = this.messageQueueService.getQueueName(
      'cic.smart_watch.measurement.push',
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
   * Subscribe to alert push queue
   */
  private async subscribeToAlertQueue(): Promise<void> {
    const queueName: string = this.messageQueueService.getQueueName(
      'cic.smart_watch.alert.push',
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
   * Handle message from cic.smart_watch.measurement.push queue
   * Step 1: Validate data Measurement of smart watch (from ClickHouse format)
   * Step 2: Convert SmartWatchEvent to PushMeasurementRequestDto
   * Step 3: Call pushMeasurements function of CmpVendorApiService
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
      this.validateSmartWatchEvents(events);
      const validatedMeasurements =
        await this.convertAndValidateMeasurements(events);
      await this.cmpVendorApiService.pushMeasurements(validatedMeasurements);

      this.logger.log(
        `[HANDLER] Successfully pushed ${validatedMeasurements.length} measurement(s) to CMP vendor API`,
      );
    } catch (error) {
      this.logger.error(
        `Error handling measurement push message: ${(error as Error).message}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }

  /**
   * Parse message content and normalize to array format
   */
  private parseMeasurementMessage(message: {
    content: Buffer;
  }): SmartWatchEvent[] {
    this.logger.log(
      `[HANDLER] Received measurement push message, content length: ${message.content.length}`,
    );

    const messageContent = JSON.parse(message.content.toString()) as
      | SmartWatchEvent
      | SmartWatchEvent[];

    return Array.isArray(messageContent) ? messageContent : [messageContent];
  }

  /**
   * Validate SmartWatchEvent array (basic validation)
   */
  private validateSmartWatchEvents(events: SmartWatchEvent[]): void {
    for (const event of events) {
      if (!event.sn || !event.company_code) {
        this.logger.error(
          `Invalid SmartWatchEvent: missing required fields (sn, company_code)`,
          JSON.stringify(event),
        );
        throw new BadRequestException(
          'Invalid SmartWatchEvent: sn and company_code are required',
        );
      }
    }

    this.logger.log(`[HANDLER] Validated ${events.length} SmartWatchEvent(s)`);
  }

  /**
   * Convert SmartWatchEvent to PushMeasurementRequestDto and validate
   */
  private async convertAndValidateMeasurements(
    events: SmartWatchEvent[],
  ): Promise<PushMeasurementRequestDto[]> {
    this.logger.log(
      `[HANDLER] Converting ${events.length} SmartWatchEvent(s) to PushMeasurementRequestDto`,
    );

    const pushMeasurements: PushMeasurementRequestDto[] = events.map((event) =>
      this.convertEventToPushMeasurement(event),
    );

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
   * Handle message from cic.smart_watch.alert.push queue
   * Step 1: Validate data Alert of smart watch (from ClickHouse format)
   * Step 2: Query ClickHouse to join with smart_watch_events to get device info
   * Step 3: Convert SmartWatchAlertEvent + SmartWatchEvent to PushAlertRequestDto
   * Step 4: Call pushAlerts function of CmpVendorApiService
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
      this.validateSmartWatchAlertEvents(alertEvents);
      const alertEventsWithDeviceInfo =
        await this.fetchAlertEventsWithDeviceInfo(alertEvents);
      const validatedAlerts = await this.convertAndValidateAlerts(
        alertEventsWithDeviceInfo,
      );
      await this.cmpVendorApiService.pushAlerts(validatedAlerts);

      this.logger.log(
        `[HANDLER] Successfully pushed ${validatedAlerts.length} alert(s) to CMP vendor API`,
      );
    } catch (error) {
      this.logger.error(
        `Error handling alert push message: ${(error as Error).message}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }

  /**
   * Parse alert message content and normalize to array format
   */
  private parseAlertMessage(message: {
    content: Buffer;
  }): SmartWatchAlertEvent[] {
    this.logger.log(
      `[HANDLER] Received alert push message, content length: ${message.content.length}`,
    );

    const messageContent = JSON.parse(message.content.toString()) as
      | SmartWatchAlertEvent
      | SmartWatchAlertEvent[];

    return Array.isArray(messageContent) ? messageContent : [messageContent];
  }

  /**
   * Validate SmartWatchAlertEvent array (basic validation)
   */
  private validateSmartWatchAlertEvents(
    alertEvents: SmartWatchAlertEvent[],
  ): void {
    for (const alertEvent of alertEvents) {
      if (!alertEvent.id || !alertEvent.event_id) {
        this.logger.error(
          `Invalid SmartWatchAlertEvent: missing required fields (id, event_id)`,
          JSON.stringify(alertEvent),
        );
        throw new BadRequestException(
          'Invalid SmartWatchAlertEvent: id and event_id are required',
        );
      }
    }

    this.logger.log(
      `[HANDLER] Validated ${alertEvents.length} SmartWatchAlertEvent(s)`,
    );
  }

  /**
   * Query ClickHouse to join alert events with smart_watch_events to get device info
   */
  private async fetchAlertEventsWithDeviceInfo(
    alertEvents: SmartWatchAlertEvent[],
  ): Promise<(SmartWatchAlertEvent & SmartWatchEvent)[]> {
    this.logger.log(
      `[HANDLER] Fetching device info for ${alertEvents.length} alert event(s) from ClickHouse`,
    );

    const eventIds = alertEvents.map((alert) => alert.event_id);

    const dataQuery = `
      SELECT 
        a.id,
        a.event_id,
        a.event_types,
        a.trigger_time,
        e.id as event_id_full,
        e.timestamp,
        e.sn,
        e.company_code,
        e.heart_rate,
        e.temperature,
        e.blood_pressure_systolic,
        e.blood_pressure_diastolic,
        e.battery,
        e.health_abnormal,
        e.fall,
        e.standstill,
        e.sos,
        e.geo_fence,
        e.restricted_zones
      FROM ${this.alertTableName} AS a
      INNER JOIN ${this.tableName} AS e ON a.event_id = e.id
      WHERE a.event_id IN ({eventIds:Array(String)})
    `;

    const params: Record<string, unknown> = {
      eventIds: eventIds,
    };

    const results = await this.clickhouseService.query<
      SmartWatchAlertEvent & SmartWatchEvent & { event_id_full: string }
    >(dataQuery, params);

    const alertEventsWithDeviceInfo: (SmartWatchAlertEvent &
      SmartWatchEvent)[] = results.map((row) => {
      const alertEvent = alertEvents.find(
        (alert) => alert.event_id === row.event_id,
      );
      if (!alertEvent) {
        throw new BadRequestException(
          `Alert event not found for event_id: ${row.event_id}`,
        );
      }
      return {
        ...alertEvent,
        ...row,
        id: alertEvent.id,
      };
    });

    this.logger.log(
      `[HANDLER] Fetched device info for ${alertEventsWithDeviceInfo.length} alert event(s)`,
    );

    return alertEventsWithDeviceInfo;
  }

  /**
   * Convert SmartWatchAlertEvent + SmartWatchEvent to PushAlertRequestDto and validate
   */
  private async convertAndValidateAlerts(
    alertEventsWithDeviceInfo: (SmartWatchAlertEvent & SmartWatchEvent)[],
  ): Promise<PushAlertRequestDto[]> {
    this.logger.log(
      `[HANDLER] Converting ${alertEventsWithDeviceInfo.length} alert event(s) to PushAlertRequestDto`,
    );

    const pushAlerts: PushAlertRequestDto[] = alertEventsWithDeviceInfo.map(
      (row) => this.convertAlertEventToPushAlert(row),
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
   * Convert SmartWatchAlertEvent + SmartWatchEvent to PushAlertRequestDto
   */
  private convertAlertEventToPushAlert(
    row: SmartWatchAlertEvent & SmartWatchEvent,
  ): PushAlertRequestDto {
    const eventTypesArray = parseEventTypes(row.event_types);
    const alertType = this.determineAlertType(row, eventTypesArray);
    const alertNum = this.calculateAlertNum(row, alertType);
    const alertLevel = this.calculateAlertLevel(alertType);
    const alertMessage = this.buildAlertMessage(alertType);
    const pushTime = this.formatTimestampForPush(
      this.normalizeTimestamp(row.timestamp),
    );
    const alertTime = this.formatTimestampForPush(
      this.normalizeTimestamp(row.trigger_time),
    );

    return {
      siteId: row.company_code || '',
      cicSiteId: undefined,
      deviceSn: row.sn || '',
      pushTime,
      alertId: row.id,
      alertType: alertType as PushAlertType,
      alertLevel: alertLevel as PushAlertLevel,
      alertMessage,
      alertTime,
      alertNum: alertNum ?? undefined,
      metadata: undefined,
    };
  }

  /**
   * Build alert message object (multi-language)
   */
  private buildAlertMessage(alertType: number): PushAlertMessageDto {
    return ALERT_MESSAGE_MAP[alertType] || DEFAULT_ALERT_MESSAGE;
  }

  /**
   * Convert SmartWatchEvent (from ClickHouse) to PushMeasurementRequestDto
   */
  private convertEventToPushMeasurement(
    event: SmartWatchEvent,
  ): PushMeasurementRequestDto {
    const measurements = this.buildPushMeasurements(event);
    const metadata = this.buildPushMetadata(event);
    const pushTime = this.formatTimestampForPush(
      this.normalizeTimestamp(event.timestamp),
    );

    return {
      siteId: event.company_code,
      cicSiteId: undefined, // Not available in ClickHouse data
      deviceSn: event.sn,
      pushTime,
      measurement: measurements,
      metadata,
    };
  }

  /**
   * Build push measurements array from SmartWatchEvent
   */
  private buildPushMeasurements(
    event: SmartWatchEvent,
  ): PushMeasurementItemDto[] {
    const measurements: PushMeasurementItemDto[] = [];

    this.addMeasurementIfExists(
      measurements,
      event.heart_rate,
      PushMeasurementType.HEART_RATE,
      'bpm',
    );
    this.addMeasurementIfExists(
      measurements,
      event.temperature,
      PushMeasurementType.TEMPERATURE,
      '°C',
    );
    this.addMeasurementIfExists(
      measurements,
      event.blood_pressure_systolic,
      PushMeasurementType.SYSTOLIC,
      'mmHg',
    );
    this.addMeasurementIfExists(
      measurements,
      event.blood_pressure_diastolic,
      PushMeasurementType.DIASTOLIC,
      'mmHg',
    );
    this.addMeasurementIfExists(
      measurements,
      event.battery,
      PushMeasurementType.BATTERY,
      '%',
    );
    this.addMeasurementIfExists(
      measurements,
      event.rssi,
      PushMeasurementType.SIGNAL_STRENGTH,
      'dBm',
    );

    if (
      event.latitude !== null &&
      event.latitude !== undefined &&
      event.longitude !== null &&
      event.longitude !== undefined
    ) {
      measurements.push({
        type: PushMeasurementType.LOCATION,
        dataType: PushDataType.STRING,
        value: `${event.latitude},${event.longitude}`,
        unit: 'coordinates',
      });
    }

    if (event.on_body !== null && event.on_body !== undefined) {
      measurements.push({
        type: PushMeasurementType.ONLINE_STATUS,
        dataType: PushDataType.STRING,
        value: event.on_body ? 'online' : 'offline',
        unit: 'status',
      });
    }

    return measurements;
  }

  /**
   * Add measurement if value exists
   */
  private addMeasurementIfExists(
    measurements: PushMeasurementItemDto[],
    value: number | null | undefined,
    type: PushMeasurementType,
    unit: string,
  ): void {
    if (value !== null && value !== undefined) {
      measurements.push({
        type,
        dataType: PushDataType.NUMBER,
        value: String(value),
        unit,
      });
    }
  }

  /**
   * Build push metadata from SmartWatchEvent
   */
  private buildPushMetadata(
    event: SmartWatchEvent,
  ): PushMeasurementMetadataDto | undefined {
    const hasLocation =
      event.latitude !== null &&
      event.latitude !== undefined &&
      event.longitude !== null &&
      event.longitude !== undefined;

    if (hasLocation) {
      const coordinateSystem = event.mode === 'gnss' ? 'WGS-84' : 'HK1980';
      return {
        coordinateSystem,
        zoneId: event.location_id || undefined,
      };
    }

    if (event.location_id) {
      return {
        zoneId: event.location_id,
      };
    }

    return undefined;
  }

  /**
   * Normalize timestamp to ISO string
   */
  private normalizeTimestamp(timestamp: Date | string): string {
    if (timestamp instanceof Date) {
      return timestamp.toISOString();
    }
    if (typeof timestamp === 'string') {
      return new Date(timestamp).toISOString();
    }
    return new Date().toISOString();
  }

  /**
   * Format timestamp to ISO 8601 with timezone offset (e.g., +08:00)
   */
  private formatTimestampForPush(timestamp: string): string {
    const date = new Date(timestamp);
    const timezoneOffset = -date.getTimezoneOffset();
    const sign = timezoneOffset >= 0 ? '+' : '-';
    const hours = Math.floor(Math.abs(timezoneOffset) / 60)
      .toString()
      .padStart(2, '0');
    const minutes = (Math.abs(timezoneOffset) % 60).toString().padStart(2, '0');
    const timezone = `${sign}${hours}:${minutes}`;

    return date.toISOString().replace('Z', timezone);
  }

  async findAll(options?: FindOptions): Promise<SmartWatch[]> {
    const records = await this.smartWatchRepository.findAll(options);
    return records;
  }

  async findAllPaginated(
    options: FindDevicesOptions,
  ): Promise<PaginationResult<SmartWatch>> {
    const {
      pageNum = 1,
      pageSize = 10,
      startTime,
      endTime,
      siteId,
      cicSiteId,
      // phone: _phone,
      deviceSn,
    } = options;

    if (!siteId && !cicSiteId) {
      throw new BadRequestException('Either siteId or cicSiteId is required');
    }

    const additionalWhere: WhereOptions = {};

    if (siteId) {
      additionalWhere.company_code = siteId;
    }

    if (deviceSn) {
      additionalWhere.id = deviceSn;
    }

    return this.paginationService.paginate<SmartWatch>(
      this.smartWatchRepository,
      {
        pageNum,
        pageSize,
        startTime,
        endTime,
        additionalWhere,
        orderBy: ['created_at', 'DESC'],
      },
      'smart_watch',
    );
  }

  async findOne(id: string): Promise<SmartWatch> {
    const record = await this.smartWatchRepository.findByPk(id);

    if (!record) {
      this.logger.warn(`Smart watch with ID ${id} not found`);
      throw new NotFoundException(`Smart watch with ID ${id} not found`);
    }

    return record;
  }

  /**
   * Find all measurements with pagination and filters
   * Query from ClickHouse smart_watch_events table
   */
  async findAllMeasurements(options: {
    pageNum?: number;
    pageSize?: number;
    startTime?: string;
    endTime?: string;
    siteId?: string;
    cicSiteId?: number;
    deviceSn?: string;
  }): Promise<PaginationResponseDto<MeasurementItem>> {
    const {
      pageNum = 1,
      pageSize = 10,
      startTime,
      endTime,
      siteId,
      cicSiteId,
      deviceSn,
    } = options;

    if (!siteId && !cicSiteId) {
      throw new BadRequestException('Either siteId or cicSiteId is required');
    }

    const offset = (pageNum - 1) * pageSize;
    const whereConditions: string[] = [];

    if (siteId) {
      whereConditions.push(`company_code = {siteId:String}`);
    }

    if (deviceSn) {
      whereConditions.push(`sn = {deviceSn:String}`);
    }

    if (startTime) {
      whereConditions.push(`timestamp >= {startTime:DateTime}`);
    }

    if (endTime) {
      whereConditions.push(`timestamp <= {endTime:DateTime}`);
    }

    const whereClause =
      whereConditions.length > 0
        ? `WHERE ${whereConditions.join(' AND ')}`
        : '';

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

    const countQuery = `SELECT count() as total FROM ${this.tableName} ${whereClause}`;
    const countResult = await this.clickhouseService.query<{ total: number }>(
      countQuery,
      params,
    );
    const totalCount = countResult[0]?.total || 0;

    const dataQuery = `
      SELECT * FROM ${this.tableName}
      ${whereClause}
      ORDER BY timestamp DESC
      LIMIT {limit:UInt64} OFFSET {offset:UInt64}
    `;

    params.limit = pageSize;
    params.offset = offset;

    const events = await this.clickhouseService.query<SmartWatchEvent>(
      dataQuery,
      params,
    );

    const list = events.map((event) => this.mapEventToResponse(event));

    return {
      list,
      totalCount: Number(totalCount),
      pageNum,
      pageSize,
    };
  }

  /**
   * Map SmartWatchEvent to response format
   */
  private mapEventToResponse(event: SmartWatchEvent): {
    siteId: string;
    cicSiteId: number | null;
    deviceSn: string;
    pushTime: string | null;
    measurement: MeasurementDto[];
    metadata: MetadataDto | null;
  } {
    const measurements = this.buildMeasurements(event);
    const pushTime = this.formatTimestamp(event.timestamp);
    const metadata = this.buildMetadata(event);

    return {
      siteId: event.company_code,
      cicSiteId: null, // Not available in table yet
      deviceSn: event.sn,
      pushTime,
      measurement: measurements,
      metadata,
    };
  }

  /**
   * Build measurements array from event data
   */
  private buildMeasurements(event: SmartWatchEvent): MeasurementDto[] {
    const measurements: MeasurementDto[] = [];

    if (event.heart_rate !== null && event.heart_rate !== undefined) {
      measurements.push({
        type: 'heartRate',
        dataType: 'Number',
        value: String(event.heart_rate),
        unit: 'bpm',
      });
    }

    if (event.temperature !== null && event.temperature !== undefined) {
      measurements.push({
        type: 'temperature',
        dataType: 'Number',
        value: String(event.temperature),
        unit: '°C',
      });
    }

    if (
      event.blood_pressure_systolic !== null &&
      event.blood_pressure_systolic !== undefined
    ) {
      measurements.push({
        type: 'systolic',
        dataType: 'Number',
        value: String(event.blood_pressure_systolic),
        unit: 'mmHg',
      });
    }

    if (
      event.blood_pressure_diastolic !== null &&
      event.blood_pressure_diastolic !== undefined
    ) {
      measurements.push({
        type: 'diastolic',
        dataType: 'Number',
        value: String(event.blood_pressure_diastolic),
        unit: 'mmHg',
      });
    }

    if (event.battery !== null && event.battery !== undefined) {
      measurements.push({
        type: 'battery',
        dataType: 'Number',
        value: String(event.battery),
        unit: '%',
      });
    }

    if (event.rssi !== null && event.rssi !== undefined) {
      measurements.push({
        type: 'signalStrength',
        dataType: 'Number',
        value: String(event.rssi),
        unit: 'dBm',
      });
    }

    if (
      event.latitude !== null &&
      event.latitude !== undefined &&
      event.longitude !== null &&
      event.longitude !== undefined
    ) {
      measurements.push({
        type: 'location',
        dataType: 'String',
        value: `${event.latitude},${event.longitude}`,
        unit: 'coordinates',
      });
    }

    const onlineStatus =
      event.event === 'data' || event.event !== null ? 'online' : 'offline';
    measurements.push({
      type: 'onlineStatus',
      dataType: 'String',
      value: onlineStatus,
      unit: 'status',
    });

    return measurements;
  }

  /**
   * Format timestamp to ISO 8601 format
   */
  private formatTimestamp(timestamp: Date | string | null): string | null {
    if (!timestamp) return null;

    const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');

    const offset = -date.getTimezoneOffset();
    const offsetHours = String(Math.floor(Math.abs(offset) / 60)).padStart(
      2,
      '0',
    );
    const offsetMinutes = String(Math.abs(offset) % 60).padStart(2, '0');
    const offsetSign = offset >= 0 ? '+' : '-';

    return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}${offsetSign}${offsetHours}:${offsetMinutes}`;
  }

  /**
   * Build metadata from event data
   */
  private buildMetadata(event: SmartWatchEvent): MetadataDto | null {
    if (!event.location_id) {
      return null;
    }

    return {
      coordinateSystem: 'WGS-84',
      zoneId: event.location_id,
    };
  }

  /**
   * Find all alerts with pagination and filters
   * Query from ClickHouse smart_watch_alert_events table and join with smart_watch_events
   */
  async findAllAlerts(options: {
    pageNum?: number;
    pageSize?: number;
    startTime?: string;
    endTime?: string;
    siteId?: string;
    cicSiteId?: number;
    deviceSn?: string;
    alertType?: number;
  }): Promise<PaginationResponseDto<AlertItem>> {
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

    if (!siteId && !cicSiteId) {
      throw new BadRequestException('Either siteId or cicSiteId is required');
    }

    const offset = (pageNum - 1) * pageSize;
    const params: Record<string, unknown> = {};
    const whereConditions: string[] = [];

    if (siteId) {
      whereConditions.push(`e.company_code = {siteId:String}`);
      params.siteId = siteId;
    }

    if (deviceSn) {
      whereConditions.push(`e.sn = {deviceSn:String}`);
      params.deviceSn = deviceSn;
    }

    if (startTime) {
      whereConditions.push(`a.trigger_time >= {startTime:DateTime}`);
      params.startTime =
        this.clickHouseDateTimeService.convertToClickHouseDateTime(startTime);
    }

    if (endTime) {
      whereConditions.push(`a.trigger_time <= {endTime:DateTime}`);
      params.endTime =
        this.clickHouseDateTimeService.convertToClickHouseDateTime(endTime);
    }

    if (alertType) {
      const eventTypeMap: Record<number, string[]> = {
        [AlertType.ABNORMAL_BLOOD_PRESSURE]: [EventType.HEALTH_ABNORMAL],
        [AlertType.ABNORMAL_BODY_TEMPERATURE]: [
          EventType.HIGH_TEMPERATURE,
          EventType.LOW_TEMPERATURE,
        ],
        [AlertType.FALL_DETECTION]: [EventType.FALL],
        [AlertType.STANDSTILL_IDLING]: [EventType.STANDSTILL],
        [AlertType.ABNORMAL_HEARTBEAT]: [
          EventType.HIGH_HEART_RATE,
          EventType.LOW_HEART_RATE,
        ],
        [AlertType.WORKER_MISSING]: [EventType.WORKER_MISSING],
        [AlertType.LOW_BATTERY]: [EventType.LOW_BATTERY],
        [AlertType.CROWD_DENSITY]: [EventType.CROWD_DENSITY],
        [AlertType.RESTRICTED_AREA_INTRUSION]: [
          EventType.ENTER_RESTRICTED_ZONE,
        ],
        [AlertType.SOS]: [EventType.SOS],
        [AlertType.OTHERS]: [
          EventType.EXIT_SAFETY_ZONE,
          EventType.WATCH_OFF,
          EventType.HELMET_OFF,
          EventType.CLOCK_IN,
          EventType.AREA_IN,
          EventType.GEO_FENCE,
        ],
      };
      const eventTypeStrings = eventTypeMap[alertType];
      if (eventTypeStrings && eventTypeStrings.length > 0) {
        const orConditions = eventTypeStrings.map(
          (_, index) => `has(a.event_types, {alertTypeFilter${index}:String})`,
        );
        whereConditions.push(`(${orConditions.join(' OR ')})`);
        for (let index = 0; index < eventTypeStrings.length; index++) {
          params[`alertTypeFilter${index}`] = eventTypeStrings[index];
        }
      }
    }

    const whereClause =
      whereConditions.length > 0
        ? `WHERE ${whereConditions.join(' AND ')}`
        : '';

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

    const dataQuery = `
      SELECT 
        a.id,
        a.event_id,
        a.event_types,
        a.trigger_time,
        e.id as event_id_full,
        e.timestamp,
        e.sn,
        e.company_code,
        e.heart_rate,
        e.temperature,
        e.blood_pressure_systolic,
        e.blood_pressure_diastolic,
        e.battery,
        e.health_abnormal,
        e.fall,
        e.standstill,
        e.sos,
        e.geo_fence,
        e.restricted_zones
      FROM ${this.alertTableName} AS a
      INNER JOIN ${this.tableName} AS e ON a.event_id = e.id
      ${whereClause}
      ORDER BY a.trigger_time DESC
      LIMIT {limit:UInt64} OFFSET {offset:UInt64}
    `;

    params.limit = pageSize;
    params.offset = offset;

    const results = await this.clickhouseService.query<
      SmartWatchAlertEvent & SmartWatchEvent & { event_id_full: string }
    >(dataQuery, params);

    const list = results.map((row) => {
      const alert = this.mapAlertToResponse(row);
      return alert;
    });

    return {
      list,
      totalCount: Number(totalCount),
      pageNum,
      pageSize,
    };
  }

  /**
   * Map alert event to response format
   */
  private mapAlertToResponse(row: SmartWatchAlertEvent & SmartWatchEvent): {
    siteId: string;
    cicSiteId: number | null;
    deviceSn: string;
    pushTime: string | null;
    alertId: string;
    alertType: number;
    alertLevel: number;
    alertMessage: AlertMessageDto | null;
    alertTime: string | null;
    alertNum: number | null;
    metadata: null;
  } {
    const eventTypesArray = parseEventTypes(row.event_types);
    const alertType = this.determineAlertType(row, eventTypesArray);
    const alertNum = this.calculateAlertNum(row, alertType);
    const alertLevel = this.calculateAlertLevel(alertType);

    return {
      siteId: row.company_code || '',
      cicSiteId: null,
      deviceSn: row.sn || '',
      pushTime: this.formatTimestamp(row.timestamp),
      alertId: row.id,
      alertType,
      alertLevel,
      alertMessage: null,
      alertTime: this.formatTimestamp(row.trigger_time),
      alertNum,
      metadata: null,
    };
  }

  /**
   * Determine alertType from event_types or fallback to event fields
   */
  private determineAlertType(
    row: SmartWatchAlertEvent & SmartWatchEvent,
    eventTypesArray: string[],
  ): number {
    if (eventTypesArray.length > 0) {
      const firstType = eventTypesArray[0];
      const alertType = mapEventTypeToAlertType(firstType);
      if (firstType === (EventType.HEALTH_ABNORMAL as string)) {
        return this.determineHealthAlertType(row);
      }
      return alertType;
    }
    return this.determineAlertTypeFromFields(row);
  }

  /**
   * Determine alertType from smart_watch_events fields (fallback)
   */
  private determineAlertTypeFromFields(
    row: SmartWatchAlertEvent & SmartWatchEvent,
  ): number {
    if (row.fall) return AlertType.FALL_DETECTION;
    if (row.standstill) return AlertType.STANDSTILL_IDLING;
    if (row.sos) return AlertType.SOS;
    if (row.health_abnormal) return this.determineHealthAlertType(row);
    if (row.battery !== null && row.battery !== undefined && row.battery < 20) {
      return AlertType.LOW_BATTERY;
    }
    return AlertType.OTHERS;
  }

  /**
   * Calculate alertNum based on alertType and event data
   */
  private calculateAlertNum(
    row: SmartWatchAlertEvent & SmartWatchEvent,
    alertType: number,
  ): number | null {
    if (alertType === (AlertType.ABNORMAL_BLOOD_PRESSURE as number)) {
      return (
        row.blood_pressure_systolic ?? row.blood_pressure_diastolic ?? null
      );
    }
    if (alertType === (AlertType.ABNORMAL_BODY_TEMPERATURE as number)) {
      return this.safeNumberConversion(row.temperature);
    }
    if (alertType === (AlertType.ABNORMAL_HEARTBEAT as number)) {
      return this.safeNumberConversion(row.heart_rate);
    }
    if (alertType === (AlertType.LOW_BATTERY as number)) {
      return this.safeNumberConversion(row.battery);
    }
    return null;
  }

  /**
   * Safely convert value to number, returning null if invalid
   */
  private safeNumberConversion(
    value: number | null | undefined,
  ): number | null {
    if (value === null || value === undefined) {
      return null;
    }
    const num = Number(value);
    return Number.isNaN(num) ? null : num;
  }

  /**
   * Calculate alertLevel based on alertType
   */
  private calculateAlertLevel(alertType: number): number {
    if (
      alertType === (AlertType.FALL_DETECTION as number) ||
      alertType === (AlertType.SOS as number)
    ) {
      return 2;
    }
    if (
      alertType === (AlertType.ABNORMAL_BLOOD_PRESSURE as number) ||
      alertType === (AlertType.ABNORMAL_BODY_TEMPERATURE as number) ||
      alertType === (AlertType.ABNORMAL_HEARTBEAT as number)
    ) {
      return 1;
    }
    return 0;
  }

  /**
   * Determine health alert type (1, 2, or 5) based on event data
   * Used when event_type is 'health_abnormal' to determine specific health issue
   * Priority: blood pressure > temperature > heart rate
   */
  private determineHealthAlertType(event: SmartWatchEvent): number {
    if (
      (event.blood_pressure_systolic !== null &&
        event.blood_pressure_systolic !== undefined) ||
      (event.blood_pressure_diastolic !== null &&
        event.blood_pressure_diastolic !== undefined)
    ) {
      return AlertType.ABNORMAL_BLOOD_PRESSURE; // 1
    }
    if (event.temperature !== null && event.temperature !== undefined) {
      return AlertType.ABNORMAL_BODY_TEMPERATURE;
    }
    if (event.heart_rate !== null && event.heart_rate !== undefined) {
      return AlertType.ABNORMAL_HEARTBEAT;
    }
    return AlertType.OTHERS;
  }
}
