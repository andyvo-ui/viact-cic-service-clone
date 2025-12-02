import { Exclude, Expose, Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { formatTimestampWithTimezone } from '../../../common/utils/timestamp.util';
import { SmartLockAlarmEvent } from '../entities/smart_lock_alarm_event.entity';
import {
  mapAlarmTypeToAlertType,
  getAlertMessage,
  getAlertLevel,
} from '../constants/alert-type.constant';

/**
 * Alert Message DTO (Multi-language)
 * Mapping from alarm_type -> alertMessage
 */
export class AlertMessageDto {
  @ApiPropertyOptional({
    description: 'Alert message in English (Hong Kong)',
    example: 'Low battery power',
  })
  @Expose()
  'en-HK'?: string;

  @ApiPropertyOptional({
    description: 'Alert message in Traditional Chinese (Hong Kong)',
    example: '低電量',
  })
  @Expose()
  'zh-HK'?: string;

  @ApiPropertyOptional({
    description: 'Alert message in Simplified Chinese (China)',
    example: '低电量',
  })
  @Expose()
  'zh-CN'?: string;
}

/**
 * Notify Recipient DTO
 * Currently not available in database, returns null
 */
export class NotifyRecipientDto {
  @ApiPropertyOptional({
    description: "Notify Recipient's name",
    example: 'Mike',
    nullable: true,
  })
  @Expose()
  name?: string | null;

  @ApiPropertyOptional({
    description: "Notify Recipient's phone number",
    example: '65460369',
    nullable: true,
  })
  @Expose()
  phone?: string | null;
}

/**
 * Metadata DTO for alerts
 * Currently not available in database, returns null for notifyRecipient
 */
export class AlertMetadataDto {
  @ApiPropertyOptional({
    description: 'Notify Recipient (name, phone)',
    type: NotifyRecipientDto,
    nullable: true,
  })
  @Expose()
  notifyRecipient?: NotifyRecipientDto | null;
}

/**
 * Alert Response DTO
 * Mapping from SmartLockAlarmEvent entity to API response format:
 * - company_code -> siteId
 * - asset_id -> deviceSn
 * - id -> alertId
 * - datetime -> pushTime (ISO 8601 format)
 * - datetime -> alertTime (ISO 8601 format)
 * - alarm_type (DB: 40,41,42,43,44,45,46,47,400,401) -> alertType (CIC: 1-9)
 *   Mapping: 45->1(Low battery), 42->2(Not locked long), 40/401->3(Lock rod/rope damaged),
 *            43/44->4(Failed unlock), 46->7(Open cover), 41/400->8(Motor abnormality),
 *            47/others->9(Others)
 * - alarm_type -> alertLevel (default 0 - Notification)
 * - alarm_type -> alertMessage (multi-language messages based on mapped alertType)
 * - cicSiteId -> null (not available yet)
 * - metadata.notifyRecipient -> null (not available in database)
 */
@Exclude()
export class AlertResponseDto {
  @ApiProperty({
    description: 'Site ID',
    example: '1693279120646',
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: SmartLockAlarmEvent | Record<string, unknown> }) =>
      (obj as SmartLockAlarmEvent).company_code ||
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
    ({ obj }: { obj: SmartLockAlarmEvent | Record<string, unknown> }) =>
      (obj as SmartLockAlarmEvent).asset_id ||
      (obj as Record<string, unknown>).deviceSn ||
      null,
  )
  deviceSn: string | null;

  @ApiProperty({
    description: 'Push Time (ISO 8601)',
    example: '2025-04-21T15:41:43+08:00',
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: SmartLockAlarmEvent | Record<string, unknown> }) => {
      const value =
        (obj as SmartLockAlarmEvent).datetime ||
        (obj as Record<string, unknown>).pushTime;
      return formatTimestampWithTimezone(value);
    },
  )
  pushTime: string | null;

  @ApiProperty({
    description: 'The unique number of the alert',
    example: '434803328403',
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: SmartLockAlarmEvent | Record<string, unknown> }) =>
      (obj as SmartLockAlarmEvent).id ||
      (obj as Record<string, unknown>).alertId ||
      null,
  )
  alertId: string | null;

  @ApiProperty({
    description: 'Alert Level (0: Notification, 1: Major, 2: Critical)',
    example: 0,
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: SmartLockAlarmEvent | Record<string, unknown> }) => {
      const event = obj as SmartLockAlarmEvent;
      const alarmType = event.alarm_type;
      const alertType = mapAlarmTypeToAlertType(alarmType);
      return getAlertLevel(alertType);
    },
  )
  alertLevel: number;

  @ApiProperty({
    description: 'Alert Time (ISO 8601)',
    example: '2025-04-21T15:41:43+08:00',
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: SmartLockAlarmEvent | Record<string, unknown> }) => {
      const value =
        (obj as SmartLockAlarmEvent).datetime ||
        (obj as Record<string, unknown>).alertTime;
      return formatTimestampWithTimezone(value);
    },
  )
  alertTime: string | null;

  @ApiProperty({
    description:
      'Type of alert (1: Low battery power, 2: Not locked for a long time, 3: The lock rod/lock rope wire is damaged, 4: Failed to unlock, 5: Shell damage, 6: The lock rod was damaged, 7: Open the cover of the main unit, 8: Motor abnormality, 9: others)',
    example: 1,
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: SmartLockAlarmEvent | Record<string, unknown> }) => {
      const event = obj as SmartLockAlarmEvent;
      const alarmType = event.alarm_type;
      return mapAlarmTypeToAlertType(alarmType);
    },
  )
  alertType: number;

  @ApiProperty({
    description: 'Alert Message Object (multi-language)',
    type: AlertMessageDto,
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: SmartLockAlarmEvent | Record<string, unknown> }) => {
      const event = obj as SmartLockAlarmEvent;
      const alarmType = event.alarm_type;
      const alertType = mapAlarmTypeToAlertType(alarmType);
      return getAlertMessage(alertType);
    },
  )
  alertMessage: AlertMessageDto;

  @ApiPropertyOptional({
    description: 'Metadata with notify recipient',
    type: AlertMetadataDto,
    nullable: true,
  })
  @Expose()
  @Transform(() => {
    // Currently not available in database, return null
    const metadata: AlertMetadataDto = {
      notifyRecipient: null,
    };
    return metadata;
  })
  metadata: AlertMetadataDto;

  // Excluded fields - not exposed in API response
  @Exclude()
  id: string;

  @Exclude()
  asset_id: string;

  @Exclude()
  company_code: string;

  @Exclude()
  gateway_id: string;

  @Exclude()
  alarm_type: number;

  @Exclude()
  datetime: Date;

  @Exclude()
  longitude: number;

  @Exclude()
  latitude: number;

  @Exclude()
  speed: number;

  @Exclude()
  mileage: number;

  @Exclude()
  cells: string;

  @Exclude()
  describe: string;

  @Exclude()
  file_index: string;
}
