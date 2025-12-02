import { Exclude, Expose, Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { formatTimestampWithTimezone } from '../../../common/utils/timestamp.util';
import {
  SmartLockEventLogs,
  SmartLockEventTypes,
} from '../entities/smart_lock_event_logs.entity';

/**
 * Measurement DTO
 * Mapping from SmartLockEventLogs:
 * - event_type -> type (mapped to "event")
 * - event_type -> value ("open" or "close" based on event_type)
 */
export class MeasurementDto {
  @ApiProperty({
    description: 'Measurement type',
    example: 'event',
    enum: ['gsmSignal', 'battery', 'event', 'onlineStatus'],
  })
  @Expose()
  type: string;

  @ApiProperty({
    description: 'The format to which the data needs to be converted',
    example: 'String',
    enum: ['String', 'Number', 'Integer'],
  })
  @Expose()
  dataType: string;

  @ApiProperty({
    description:
      'Measurement value, The data is transmitted in string form and then converted by dataType, when type is event, the value is open/close',
    example: 'open',
  })
  @Expose()
  value: string;

  @ApiProperty({
    description: 'The unit of value',
    example: '',
  })
  @Expose()
  unit: string;
}

/**
 * Metadata DTO for measurement
 * Note: operatorName is not available from card field, always null
 */
export class MeasurementMetadataDto {
  @ApiPropertyOptional({
    description: 'The operator name, when the type is event, it is not empty',
    example: 'jack',
    nullable: true,
  })
  @Expose()
  operatorName: string | null;
}

/**
 * Measurement Response DTO
 * Mapping from SmartLockEventLogs entity to API response format:
 * - company_code -> siteId
 * - asset_id -> deviceSn
 * - datetime -> pushTime (ISO 8601 format)
 * - cicSiteId -> null (not available yet)
 * - event_type -> measurement.type ("event")
 * - event_type -> measurement.value ("open" or "close")
 * - card -> metadata.operatorName (when type is event)
 */
@Exclude()
export class MeasurementResponseDto {
  @ApiProperty({
    description: 'Site ID',
    example: '1693279120646',
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: SmartLockEventLogs | Record<string, unknown> }) =>
      (obj as SmartLockEventLogs).company_code ||
      (obj as Record<string, unknown>).siteId ||
      null,
  )
  siteId: string | null;

  @ApiPropertyOptional({
    description: 'CIC Site ID',
    example: null,
    nullable: true,
  })
  @Expose()
  @Transform(() => null)
  cicSiteId: number | null = null;

  @ApiProperty({
    description: 'Device SN',
    example: '791405004873',
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: SmartLockEventLogs | Record<string, unknown> }) =>
      (obj as SmartLockEventLogs).asset_id ||
      (obj as Record<string, unknown>).deviceSn ||
      null,
  )
  deviceSn: string | null;

  @ApiProperty({
    description: 'Push Time (ISO 8601)',
    example: '2025-01-06T14:40:16+08:00',
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: SmartLockEventLogs | Record<string, unknown> }) => {
      const value =
        (obj as SmartLockEventLogs).datetime ||
        (obj as Record<string, unknown>).pushTime;
      return formatTimestampWithTimezone(value);
    },
  )
  pushTime: string | null;

  @ApiProperty({
    description: 'Measurement object',
    type: MeasurementDto,
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: SmartLockEventLogs | Record<string, unknown> }) => {
      const event = obj as SmartLockEventLogs;
      const eventType = event.event_type;

      // Map event_type to measurement value ("open" or "close")
      let value = '';
      if (
        eventType === SmartLockEventTypes.UNLOCK ||
        eventType === SmartLockEventTypes.INTO_THE_AREA_UNBLOCKED ||
        eventType === SmartLockEventTypes.UNPACK_DOOR
      ) {
        value = 'open';
      } else if (
        eventType === SmartLockEventTypes.CLOSE_THE_LOCK ||
        eventType === SmartLockEventTypes.OUT_OF_THE_AREA_SEAL ||
        eventType === SmartLockEventTypes.CLOSE_BOX_DOOR
      ) {
        value = 'close';
      } else {
        // Default to "open" if unknown event type
        value = 'open';
      }

      return {
        type: 'event',
        dataType: 'String',
        value: value,
        unit: '',
      };
    },
  )
  measurement: MeasurementDto;

  @ApiPropertyOptional({
    description: 'Metadata with operator name',
    type: MeasurementMetadataDto,
    nullable: true,
  })
  @Expose()
  @Transform(() => {
    // operatorName is not available from card field
    // Always return null for operatorName
    const metadata: MeasurementMetadataDto = {
      operatorName: null,
    };
    return metadata;
  })
  metadata: MeasurementMetadataDto;

  // Excluded fields - not exposed in API response
  @Exclude()
  id: string;

  @Exclude()
  asset_id: string;

  @Exclude()
  company_code: string;

  @Exclude()
  event_type: SmartLockEventTypes;

  @Exclude()
  unlock_type: string;

  @Exclude()
  datetime: Date;

  @Exclude()
  card: string;

  @Exclude()
  password: string;
}
