import {
  Injectable,
  NotFoundException,
  Logger,
  BadRequestException,
  OnModuleInit,
  Inject,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { WhereOptions } from 'sequelize';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { SmartLockDeviceInfo } from '../entities/smart_lock_device_info.entity';
import { SmartLockEventLogs } from '../entities/smart_lock_event_logs.entity';
import { SmartLockAlarmEvent } from '../entities/smart_lock_alarm_event.entity';
import { SmartLockEvent } from '../entities/smart-lock-event.interface';
import { SmartLockAlertEvent } from '../entities/smart-lock-alert-event.interface';
import {
  PaginationService,
  PaginationResult,
} from '../../../common/services/pagination.service';
import { numberToStringBidirectional } from '../../../common/utils/string-hash.util';
import type { IMessageQueueService } from '../../../common/interfaces/message-queue.interface';
import { CmpOAuthService } from '../../../common/services/cmp-oauth.service';
import {
  PushMeasurementRequestDto,
  PushMeasurementItemDto,
  PushMeasurementMetadataDto,
  PushMeasurementType,
  PushDataType,
} from '../dto/push-measurement-request.dto';
import {
  PushAlertRequestDto,
  PushAlertMessageDto,
  PushAlertMetadataDto,
} from '../dto/push-alert-request.dto';
import {
  mapAlarmTypeToAlertType,
  getAlertMessage,
  getAlertLevel,
} from '../constants/alert-type.constant';
import { formatTimestampWithTimezone } from '../../../common/utils/timestamp.util';
import {
  FindDevicesOptions,
  FindMeasurementsOptions,
  FindAlertsOptions,
} from '../interfaces/find-options.interface';

@Injectable()
export class SmartLocksService implements OnModuleInit {
  private readonly logger = new Logger(SmartLocksService.name);

  constructor(
    @InjectModel(SmartLockDeviceInfo)
    private readonly smartLockDeviceInfoRepository: typeof SmartLockDeviceInfo,
    @InjectModel(SmartLockEventLogs)
    private readonly smartLockEventLogsRepository: typeof SmartLockEventLogs,
    @InjectModel(SmartLockAlarmEvent)
    private readonly smartLockAlarmEventRepository: typeof SmartLockAlarmEvent,
    private readonly paginationService: PaginationService,
    @Inject('IMessageQueueService')
    private readonly messageQueueService: IMessageQueueService,
    private readonly cmpOAuthService: CmpOAuthService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.subscribeToMeasurementQueue();
    await this.subscribeToAlertQueue();
    const activeQueues = this.messageQueueService.getSubscribers();
    this.logger.log(
      `SmartLocksService initialized with ${activeQueues.length} active queue(s): ${activeQueues.join(', ')}`,
    );
  }

  /**
   * Subscribe to measurement push queue
   */
  private async subscribeToMeasurementQueue(): Promise<void> {
    const queueName: string = this.messageQueueService.getQueueName(
      'cic.smart_lock.measurement.push',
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
      'cic.smart_lock.alert.push',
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
   * Handle message from cic.smart_lock.measurement.push queue
   * Step 1: Validate data Measurement of smart lock (from RabbitMQ format)
   * Step 2: Convert SmartLockEvent to PushMeasurementRequestDto
   * Step 3: Call CMP API to push measurements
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
      this.logger.debug(
        `[HANDLER] Parsed ${events.length} event(s) from message: ${JSON.stringify(events, null, 2)}`,
      );
      this.validateSmartLockEvents(events);
      const validatedMeasurements =
        await this.convertAndValidateMeasurements(events);

      // Log data that will be pushed to CMP API
      this.logger.log(
        `[HANDLER] Data to push to CMP API (${validatedMeasurements.length} measurement(s)):`,
      );
      this.logger.log(JSON.stringify(validatedMeasurements, null, 2));

      try {
        const response = await this.cmpOAuthService.callApi(
          '/api/v1.0.0/measurementTypes/Lock_and_Key/measurements',
          'POST',
          validatedMeasurements,
        );

        this.logger.log(
          `[HANDLER] handleMeasurementPushMessage successfully: ${validatedMeasurements.length} measurement(s) pushed`,
        );
        if (response) {
          this.logger.debug(
            `[HANDLER] CMP API response: ${JSON.stringify(response, null, 2)}`,
          );
        }
      } catch (cmpError) {
        // Handle CMP API errors gracefully
        // If CMP config is not available, log warning instead of throwing error
        const errorMessage =
          cmpError instanceof Error ? cmpError.message : 'Unknown error';
        if (
          errorMessage.includes('CMP_CLIENT_ID') ||
          errorMessage.includes('CMP_CLIENT_SECRET') ||
          errorMessage.includes('must be configured')
        ) {
          this.logger.warn(
            `[HANDLER] CMP API not configured, skipping push. Data was validated successfully (${validatedMeasurements.length} measurement(s)). Error: ${errorMessage}`,
          );
          // Don't throw error - data is valid, just CMP API is not available
          return;
        }
        // For other CMP API errors, re-throw
        throw cmpError;
      }
    } catch (error) {
      this.logger.error(
        `[HANDLER] Error handleMeasurementPushMessage: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      if (error instanceof Error && error.stack) {
        this.logger.error(`[HANDLER] Error stack: ${error.stack}`);
      }
      throw error;
    }
  }

  /**
   * Parse message content and normalize to array format
   */
  private parseMeasurementMessage(message: {
    content: Buffer;
  }): SmartLockEvent[] {
    this.logger.log(
      `[HANDLER] Received measurement push message, content length: ${message.content.length}`,
    );

    const messageContent = JSON.parse(message.content.toString()) as
      | SmartLockEvent
      | SmartLockEvent[];

    return Array.isArray(messageContent) ? messageContent : [messageContent];
  }

  /**
   * Validate SmartLockEvent array (basic validation)
   */
  private validateSmartLockEvents(events: SmartLockEvent[]): void {
    for (const event of events) {
      if (!event.asset_id || !event.company_code || !event.event_type) {
        this.logger.error(
          `Invalid SmartLockEvent: missing required fields (asset_id, company_code, event_type)`,
          JSON.stringify(event),
        );
        throw new BadRequestException(
          'Invalid SmartLockEvent: asset_id, company_code, and event_type are required',
        );
      }
    }

    this.logger.log(`[HANDLER] Validated ${events.length} SmartLockEvent(s)`);
  }

  /**
   * Convert SmartLockEvent to PushMeasurementRequestDto and validate
   */
  private async convertAndValidateMeasurements(
    events: SmartLockEvent[],
  ): Promise<PushMeasurementRequestDto[]> {
    this.logger.log(
      `[HANDLER] Converting ${events.length} SmartLockEvent(s) to PushMeasurementRequestDto`,
    );

    const pushMeasurements: PushMeasurementRequestDto[] = events.map((event) =>
      this.convertEventToPushMeasurement(event),
    );

    // Log converted data before validation
    this.logger.log(
      `[HANDLER] Converted measurements (before validation): ${JSON.stringify(pushMeasurements, null, 2)}`,
    );

    const validatedMeasurements: PushMeasurementRequestDto[] = [];

    for (const measurement of pushMeasurements) {
      // Log before transformation
      this.logger.log(
        `[HANDLER] Converting measurement object: ${JSON.stringify(measurement, null, 2)}`,
      );

      // Validate nested measurement object first
      const measurementItemDto = plainToInstance(
        PushMeasurementItemDto,
        measurement.measurement,
      );
      const measurementErrors = await validate(measurementItemDto, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });

      if (measurementErrors.length > 0) {
        const errorMessages = measurementErrors
          .map((error) => Object.values(error.constraints || {}).join(', '))
          .join('; ');
        this.logger.error(
          `[HANDLER] Invalid measurement item: ${errorMessages}`,
        );
        this.logger.error(
          `[HANDLER] Invalid measurement item DTO: ${JSON.stringify(measurementItemDto, null, 2)}`,
        );
        throw new BadRequestException(
          `Invalid measurement item: ${errorMessages}`,
        );
      }

      // Validate metadata if exists
      let metadataDto: PushMeasurementMetadataDto | undefined;
      if (measurement.metadata) {
        metadataDto = plainToInstance(
          PushMeasurementMetadataDto,
          measurement.metadata,
        );
        const metadataErrors = await validate(metadataDto, {
          whitelist: true,
          forbidNonWhitelisted: true,
        });

        if (metadataErrors.length > 0) {
          const errorMessages = metadataErrors
            .map((error) => Object.values(error.constraints || {}).join(', '))
            .join('; ');
          this.logger.error(`[HANDLER] Invalid metadata: ${errorMessages}`);
          throw new BadRequestException(`Invalid metadata: ${errorMessages}`);
        }
      }

      // Build the DTO with validated nested objects
      const measurementDto = plainToInstance(PushMeasurementRequestDto, {
        ...measurement,
        measurement: measurementItemDto,
        metadata: metadataDto,
      });

      // Log after transformation
      this.logger.log(
        `[HANDLER] Transformed DTO: ${JSON.stringify(measurementDto, null, 2)}`,
      );
      const measurementObj = measurementDto.measurement;
      this.logger.log(
        `[HANDLER] Measurement type: ${typeof measurementObj}, is object: ${typeof measurementObj === 'object' && !Array.isArray(measurementObj)}, has type: ${measurementObj?.type}`,
      );

      const errors = await validate(measurementDto, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });

      if (errors.length > 0) {
        // Log detailed error information
        const errorDetails = errors.map((error) => {
          const constraints = error.constraints || {};
          const property = error.property;
          const value = (error.target as Record<string, unknown>)?.[property];
          return {
            property,
            value,
            constraints: Object.keys(constraints).map(
              (key) => `${key}: ${constraints[key]}`,
            ),
          };
        });

        this.logger.error(
          `[HANDLER] Validation errors: ${JSON.stringify(errorDetails, null, 2)}`,
        );
        this.logger.error(
          `[HANDLER] Invalid measurement DTO: ${JSON.stringify(measurementDto, null, 2)}`,
        );
        this.logger.error(
          `[HANDLER] Original measurement object: ${JSON.stringify(measurement, null, 2)}`,
        );

        const errorMessages = errors
          .map((error) => {
            const constraints = error.constraints || {};
            return `${error.property}: ${Object.values(constraints).join(', ')}`;
          })
          .join('; ');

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
   * Convert SmartLockEvent (from RabbitMQ) to PushMeasurementRequestDto
   * Mapping from SmartLockEvent:
   * - company_code -> siteId
   * - asset_id -> deviceSn
   * - datetime -> pushTime (ISO 8601 format)
   * - event_type -> measurement.type ("event")
   * - event_type -> measurement.value ("open" or "close")
   * - metadata.operatorName -> null (not available from card field)
   */
  private convertEventToPushMeasurement(
    event: SmartLockEvent,
  ): PushMeasurementRequestDto {
    const measurement = this.buildPushMeasurement(event);
    const metadata = this.buildPushMetadata();
    const pushTime = this.formatTimestampForPush(
      this.normalizeTimestamp(event.datetime),
    );

    const result: PushMeasurementRequestDto = {
      siteId: event.company_code,
      cicSiteId: undefined, // Not available in RabbitMQ data
      deviceSn: event.asset_id,
      pushTime,
      measurement,
      metadata, // Always include metadata with operatorName: null
    };

    this.logger.debug(
      `[HANDLER] Converted event to push measurement: Event: asset_id=${event.asset_id}, company_code=${event.company_code}, event_type=${event.event_type}; Result: deviceSn=${result.deviceSn}, siteId=${result.siteId}, pushTime=${result.pushTime}, measurement.value=${result.measurement.value}`,
    );

    return result;
  }

  /**
   * Build push measurement from SmartLockEvent
   * Maps event_type to measurement value ("open" or "close")
   */
  private buildPushMeasurement(event: SmartLockEvent): {
    type: PushMeasurementType;
    dataType: PushDataType;
    value: string;
    unit: string;
  } {
    // Map event_type to measurement value ("open" or "close")
    // event.event_type is a string from RabbitMQ, compare with enum string values
    const eventType = event.event_type;
    let value = '';
    if (
      eventType === 'unlock' ||
      eventType === 'into_the_area_unblocked' ||
      eventType === 'unpack_door'
    ) {
      value = 'open';
    } else if (
      eventType === 'close_the_lock' ||
      eventType === 'out_of_the_area_seal' ||
      eventType === 'close_box_door'
    ) {
      value = 'close';
    } else {
      // Default to "open" if unknown event type
      value = 'open';
    }

    return {
      type: PushMeasurementType.EVENT,
      dataType: PushDataType.STRING,
      value: value,
      unit: '',
    };
  }

  /**
   * Build push metadata from SmartLockEvent
   * Note: operatorName is not available from card field, always null
   */
  private buildPushMetadata(): {
    operatorName: null;
  } {
    // operatorName is not available from card field, always null
    return {
      operatorName: null,
    };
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
    const result = formatTimestampWithTimezone(timestamp);
    if (!result) {
      throw new Error(`Invalid timestamp: ${timestamp}`);
    }
    return result;
  }

  /**
   * Handle message from cic.smart_lock.alert.push queue
   * Step 1: Validate data Alert of smart lock (from RabbitMQ format)
   * Step 2: Convert SmartLockAlertEvent to PushAlertRequestDto
   * Step 3: Call CMP API to push alerts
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
      this.logger.debug(
        `[HANDLER] Parsed ${alertEvents.length} alert event(s) from message: ${JSON.stringify(alertEvents, null, 2)}`,
      );
      this.validateSmartLockAlertEvents(alertEvents);
      const validatedAlerts = await this.convertAndValidateAlerts(alertEvents);

      // Log data that will be pushed to CMP API
      this.logger.log(
        `[HANDLER] Data to push to CMP API (${validatedAlerts.length} alert(s)):`,
      );
      this.logger.log(JSON.stringify(validatedAlerts, null, 2));

      try {
        const response = await this.cmpOAuthService.callApi(
          '/api/v1.0.0/measurementTypes/Lock_and_Key/alerts',
          'POST',
          validatedAlerts,
        );

        this.logger.log(
          `[HANDLER] handleAlertPushMessage successfully: ${validatedAlerts.length} alert(s) pushed`,
        );
        if (response) {
          this.logger.debug(
            `[HANDLER] CMP API response: ${JSON.stringify(response, null, 2)}`,
          );
        }
      } catch (cmpError) {
        // Handle CMP API errors gracefully
        // If CMP config is not available, log warning instead of throwing error
        const errorMessage =
          cmpError instanceof Error ? cmpError.message : 'Unknown error';
        if (
          errorMessage.includes('CMP_CLIENT_ID') ||
          errorMessage.includes('CMP_CLIENT_SECRET') ||
          errorMessage.includes('must be configured')
        ) {
          this.logger.warn(
            `[HANDLER] CMP API not configured, skipping push. Data was validated successfully (${validatedAlerts.length} alert(s)). Error: ${errorMessage}`,
          );
          // Don't throw error - data is valid, just CMP API is not available
          return;
        }
        // For other CMP API errors, re-throw
        throw cmpError;
      }
    } catch (error) {
      this.logger.error(
        `[HANDLER] Error handleAlertPushMessage: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      if (error instanceof Error && error.stack) {
        this.logger.error(`[HANDLER] Error stack: ${error.stack}`);
      }
      throw error;
    }
  }

  /**
   * Parse alert message content and normalize to array format
   */
  private parseAlertMessage(message: {
    content: Buffer;
  }): SmartLockAlertEvent[] {
    this.logger.log(
      `[HANDLER] Received alert push message, content length: ${message.content.length}`,
    );

    const messageContent = JSON.parse(message.content.toString()) as
      | SmartLockAlertEvent
      | SmartLockAlertEvent[];

    return Array.isArray(messageContent) ? messageContent : [messageContent];
  }

  /**
   * Validate SmartLockAlertEvent array (basic validation)
   */
  private validateSmartLockAlertEvents(
    alertEvents: SmartLockAlertEvent[],
  ): void {
    for (const alertEvent of alertEvents) {
      if (
        !alertEvent.asset_id ||
        !alertEvent.company_code ||
        alertEvent.alarm_type === null ||
        alertEvent.alarm_type === undefined
      ) {
        this.logger.error(
          `Invalid SmartLockAlertEvent: missing required fields (asset_id, company_code, alarm_type)`,
          JSON.stringify(alertEvent),
        );
        throw new BadRequestException(
          'Invalid SmartLockAlertEvent: asset_id, company_code, and alarm_type are required',
        );
      }
    }

    this.logger.log(
      `[HANDLER] Validated ${alertEvents.length} SmartLockAlertEvent(s)`,
    );
  }

  /**
   * Convert SmartLockAlertEvent to PushAlertRequestDto and validate
   */
  private async convertAndValidateAlerts(
    alertEvents: SmartLockAlertEvent[],
  ): Promise<PushAlertRequestDto[]> {
    this.logger.log(
      `[HANDLER] Converting ${alertEvents.length} SmartLockAlertEvent(s) to PushAlertRequestDto`,
    );

    const pushAlerts: PushAlertRequestDto[] = alertEvents.map((event) =>
      this.convertAlertEventToPushAlert(event),
    );

    // Log converted data before validation
    this.logger.log(
      `[HANDLER] Converted alerts (before validation): ${JSON.stringify(pushAlerts, null, 2)}`,
    );

    const validatedAlerts: PushAlertRequestDto[] = [];

    for (const alert of pushAlerts) {
      // Log before transformation
      this.logger.log(
        `[HANDLER] Converting alert object: ${JSON.stringify(alert, null, 2)}`,
      );

      // Validate nested alertMessage object first
      const alertMessageDto = plainToInstance(
        PushAlertMessageDto,
        alert.alertMessage,
      );
      const alertMessageErrors = await validate(alertMessageDto, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });

      if (alertMessageErrors.length > 0) {
        const errorMessages = alertMessageErrors
          .map((error) => Object.values(error.constraints || {}).join(', '))
          .join('; ');
        this.logger.error(`[HANDLER] Invalid alert message: ${errorMessages}`);
        this.logger.error(
          `[HANDLER] Invalid alert message DTO: ${JSON.stringify(alertMessageDto, null, 2)}`,
        );
        throw new BadRequestException(
          `Invalid alert message: ${errorMessages}`,
        );
      }

      // Validate metadata if exists
      let metadataDto: PushAlertMetadataDto | undefined;
      if (alert.metadata) {
        metadataDto = plainToInstance(PushAlertMetadataDto, alert.metadata);
        const metadataErrors = await validate(metadataDto, {
          whitelist: true,
          forbidNonWhitelisted: true,
        });

        if (metadataErrors.length > 0) {
          const errorMessages = metadataErrors
            .map((error) => Object.values(error.constraints || {}).join(', '))
            .join('; ');
          this.logger.error(`[HANDLER] Invalid metadata: ${errorMessages}`);
          throw new BadRequestException(`Invalid metadata: ${errorMessages}`);
        }
      }

      // Build the DTO with validated nested objects
      const alertDto = plainToInstance(PushAlertRequestDto, {
        ...alert,
        alertMessage: alertMessageDto,
        metadata: metadataDto,
      });

      // Log after transformation
      this.logger.log(
        `[HANDLER] Transformed DTO: ${JSON.stringify(alertDto, null, 2)}`,
      );

      const errors = await validate(alertDto, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });

      if (errors.length > 0) {
        // Log detailed error information
        const errorDetails = errors.map((error) => {
          const constraints = error.constraints || {};
          const property = error.property;
          const value = (error.target as Record<string, unknown>)?.[property];
          return {
            property,
            value,
            constraints: Object.keys(constraints).map(
              (key) => `${key}: ${constraints[key]}`,
            ),
          };
        });

        this.logger.error(
          `[HANDLER] Validation errors: ${JSON.stringify(errorDetails, null, 2)}`,
        );
        this.logger.error(
          `[HANDLER] Invalid alert DTO: ${JSON.stringify(alertDto, null, 2)}`,
        );
        this.logger.error(
          `[HANDLER] Original alert object: ${JSON.stringify(alert, null, 2)}`,
        );

        const errorMessages = errors
          .map((error) => {
            const constraints = error.constraints || {};
            return `${error.property}: ${Object.values(constraints).join(', ')}`;
          })
          .join('; ');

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
   * Convert SmartLockAlertEvent (from RabbitMQ) to PushAlertRequestDto
   * Mapping from SmartLockAlertEvent:
   * - company_code -> siteId
   * - asset_id -> deviceSn
   * - id -> alertId
   * - datetime -> pushTime (ISO 8601 format)
   * - datetime -> alertTime (ISO 8601 format)
   * - alarm_type -> alertType (mapped to 1-9)
   * - alarm_type -> alertLevel (default 0 - Notification)
   * - alarm_type -> alertMessage (multi-language messages)
   * - cicSiteId -> null (not available yet)
   * - metadata.notifyRecipient -> null (not available in database)
   */
  private convertAlertEventToPushAlert(
    event: SmartLockAlertEvent,
  ): PushAlertRequestDto {
    const alarmType = event.alarm_type;
    const alertType = mapAlarmTypeToAlertType(alarmType);
    const alertLevel = getAlertLevel(alertType);
    const alertMessage = getAlertMessage(alertType);
    const pushTime = this.formatTimestampForPush(
      this.normalizeTimestamp(event.datetime),
    );
    const alertTime = this.formatTimestampForPush(
      this.normalizeTimestamp(event.datetime),
    );

    const result: PushAlertRequestDto = {
      siteId: event.company_code,
      cicSiteId: undefined, // Not available in RabbitMQ data
      deviceSn: event.asset_id,
      pushTime,
      alertId: event.id || '',
      alertLevel: alertLevel,
      alertTime,
      alertType: alertType,
      alertMessage: {
        'zh-CN': alertMessage['zh-CN'],
        'zh-HK': alertMessage['zh-HK'],
        'en-HK': alertMessage['en-HK'],
      },
      metadata: {
        notifyRecipient: null, // Not available in database
      },
    };

    this.logger.debug(
      `[HANDLER] Converted alert event to push alert: Event: asset_id=${event.asset_id}, company_code=${event.company_code}, alarm_type=${event.alarm_type}; Result: deviceSn=${result.deviceSn}, siteId=${result.siteId}, alertType=${result.alertType}, alertLevel=${result.alertLevel}`,
    );

    return result;
  }

  /**
   * Find all smart lock devices with pagination
   * Query from MySQL smart_lock_device_info table
   */
  async findAllPaginated(
    options: FindDevicesOptions,
  ): Promise<PaginationResult<SmartLockDeviceInfo>> {
    const { pageNum = 1, pageSize = 10, siteId, cicSiteId } = options;

    if (!siteId && !cicSiteId) {
      throw new BadRequestException('Either siteId or cicSiteId is required');
    }

    const additionalWhere: WhereOptions = {};

    // Handle siteId or cicSiteId
    if (siteId) {
      additionalWhere.company_code = siteId;
    } else if (cicSiteId) {
      // Convert cicSiteId back to siteId string for querying
      // Using numberToStringBidirectional to reverse the conversion
      const convertedSiteId = numberToStringBidirectional(cicSiteId);
      if (convertedSiteId) {
        additionalWhere.company_code = convertedSiteId;
      } else {
        // Fallback: try to match by converting all company_code values
        // This is less efficient but handles edge cases
        this.logger.warn(
          `Could not convert cicSiteId ${cicSiteId} to siteId, query might fail`,
        );
      }
    }

    return this.paginationService.paginate<SmartLockDeviceInfo>(
      this.smartLockDeviceInfoRepository,
      {
        pageNum,
        pageSize,
        additionalWhere,
        orderBy: ['created_at', 'DESC'],
      },
    );
  }

  /**
   * Find one smart lock device by ID
   */
  async findOne(id: string): Promise<SmartLockDeviceInfo> {
    const record = await this.smartLockDeviceInfoRepository.findByPk(id);

    if (!record) {
      this.logger.warn(`Smart lock device with ID ${id} not found`);
      throw new NotFoundException(`Smart lock device with ID ${id} not found`);
    }

    return record;
  }

  /**
   * Find all smart lock measurements with pagination
   * Query from MySQL smart_lock_event_logs table
   * Mapping from SmartLockEventLogs:
   * - company_code -> siteId
   * - asset_id -> deviceSn
   * - datetime -> pushTime
   * - event_type -> measurement.type ("event")
   * - event_type -> measurement.value ("open" or "close")
   * - card -> metadata.operatorName
   */
  async findAllMeasurements(
    options: FindMeasurementsOptions,
  ): Promise<PaginationResult<SmartLockEventLogs>> {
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

    const additionalWhere: WhereOptions = {};

    // Handle siteId or cicSiteId
    if (siteId) {
      additionalWhere.company_code = siteId;
    } else if (cicSiteId) {
      // Convert cicSiteId back to siteId string for querying
      const convertedSiteId = numberToStringBidirectional(cicSiteId);
      if (convertedSiteId) {
        additionalWhere.company_code = convertedSiteId;
      } else {
        this.logger.warn(
          `Could not convert cicSiteId ${cicSiteId} to siteId, query might fail`,
        );
      }
    }

    // Handle deviceSn filter
    if (deviceSn) {
      additionalWhere.asset_id = deviceSn;
    }

    return this.paginationService.paginate<SmartLockEventLogs>(
      this.smartLockEventLogsRepository,
      {
        pageNum,
        pageSize,
        startTime,
        endTime,
        additionalWhere,
        orderBy: ['datetime', 'DESC'], // Order by datetime DESC as per docs
        timeField: 'datetime', // Use datetime field for time filtering
      },
    );
  }

  /**
   * Find all smart lock alerts with pagination
   * Query from MySQL smart_lock_alarm_events table
   * Mapping from SmartLockAlarmEvent:
   * - company_code -> siteId
   * - asset_id -> deviceSn
   * - id -> alertId
   * - datetime -> pushTime (ISO 8601 format)
   * - datetime -> alertTime (ISO 8601 format)
   * - alarm_type (DB: 40,41,42,43,44,45,46,47,400,401) -> alertType (CIC: 1-9)
   *   See mapAlarmTypeToAlertType() in alert-type.constant.ts for mapping details
   * - alarm_type -> alertLevel (default 0 - Notification)
   * - alarm_type -> alertMessage (multi-language messages based on mapped alertType)
   * - cicSiteId -> null (not available yet)
   * - metadata.notifyRecipient -> null (not available in database)
   */
  async findAllAlerts(
    options: FindAlertsOptions,
  ): Promise<PaginationResult<SmartLockAlarmEvent>> {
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

    const additionalWhere: WhereOptions = {};

    // Handle siteId or cicSiteId
    if (siteId) {
      additionalWhere.company_code = siteId;
    } else if (cicSiteId) {
      // Convert cicSiteId back to siteId string for querying
      const convertedSiteId = numberToStringBidirectional(cicSiteId);
      if (convertedSiteId) {
        additionalWhere.company_code = convertedSiteId;
      } else {
        this.logger.warn(
          `Could not convert cicSiteId ${cicSiteId} to siteId, query might fail`,
        );
      }
    }

    // Handle deviceSn filter
    if (deviceSn) {
      additionalWhere.asset_id = deviceSn;
    }

    return this.paginationService.paginate<SmartLockAlarmEvent>(
      this.smartLockAlarmEventRepository,
      {
        pageNum,
        pageSize,
        startTime,
        endTime,
        additionalWhere,
        orderBy: ['datetime', 'DESC'], // Order by datetime DESC as per docs
        timeField: 'datetime', // Use datetime field for time filtering
      },
    );
  }
}
