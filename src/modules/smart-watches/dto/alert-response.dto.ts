import { Exclude, Expose, Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Alert Message DTO (Multi-language)
 */
export class AlertMessageDto {
  @ApiPropertyOptional({
    description: 'Alert message in English (Hong Kong)',
    example: 'Abnormal body temperature',
  })
  @Expose()
  'en-HK'?: string;

  @ApiPropertyOptional({
    description: 'Alert message in Traditional Chinese (Hong Kong)',
    example: '異常體溫',
  })
  @Expose()
  'zh-HK'?: string;

  @ApiPropertyOptional({
    description: 'Alert message in Simplified Chinese (China)',
    example: '异常体温',
  })
  @Expose()
  'zh-CN'?: string;
}

/**
 * Notify Recipient DTO
 */
export class NotifyRecipientDto {
  @ApiPropertyOptional({
    description: "Notify Recipient's name",
    example: 'Mike',
  })
  @Expose()
  name?: string;

  @ApiPropertyOptional({
    description: "Notify Recipient's phone number",
    example: '65460369',
  })
  @Expose()
  phone?: string;
}

/**
 * Metadata DTO for alerts
 */
export class AlertMetadataDto {
  @ApiPropertyOptional({
    description: 'Image URL for the alert',
    example: 'https://xxxx.jpeg',
  })
  @Expose()
  imageUrl?: string;

  @ApiPropertyOptional({
    description: 'Notify Recipient (name, phone)',
    type: NotifyRecipientDto,
  })
  @Expose()
  notifyRecipient?: NotifyRecipientDto;
}

/**
 * Alert Response DTO
 * Mapping from SmartWatchAlertEvent and SmartWatchEvent:
 * - company_code -> siteId
 * - sn -> deviceSn
 * - trigger_time -> alertTime
 * - timestamp -> pushTime
 * - event_types -> alertType
 * - alert fields from smart_watch_events -> alertNum, alertLevel
 */
@Exclude()
export class AlertResponseDto {
  @ApiProperty({
    description: 'Site ID',
    example: '1693279120646',
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: Record<string, unknown> }) =>
      (obj.company_code as string) || (obj.siteId as string),
  )
  siteId: string;

  @ApiPropertyOptional({
    description: 'cicSiteId',
    example: null,
    nullable: true,
  })
  @Expose()
  @Transform(() => null)
  cicSiteId: number | null = null;

  @ApiProperty({
    description: 'Device SN',
    example: '868655077658237',
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: Record<string, unknown> }) =>
      (obj.sn as string) || (obj.deviceSn as string),
  )
  deviceSn: string;

  @ApiProperty({
    description: 'Push Time (ISO 8601)',
    example: '2025-01-06T14:40:16+08:00',
  })
  @Expose()
  @Transform(({ obj }: { obj: Record<string, unknown> }) => {
    const value =
      (obj.timestamp as Date | string) || (obj.pushTime as Date | string);
    if (!value) return null;
    if (value instanceof Date) {
      const date = value;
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
    return value;
  })
  pushTime: string | null;

  @ApiProperty({
    description: 'The unique number of the alert',
    example: '30284930284',
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: Record<string, unknown> }) =>
      (obj.alert_id as string) || (obj.alertId as string) || (obj.id as string),
  )
  alertId: string;

  @ApiProperty({
    description: 'Alert Type',
    example: 2,
    enum: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: Record<string, unknown> }) =>
      (obj.alert_type as number) || (obj.alertType as number) || null,
  )
  alertType: number;

  @ApiPropertyOptional({
    description: 'Alert Level (default 0)',
    example: 0,
    enum: [0, 1, 2],
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: Record<string, unknown> }) =>
      (obj.alert_level as number | undefined) ?? 0,
  )
  alertLevel: number = 0;

  @ApiPropertyOptional({
    description: 'Alert Message Object',
    type: AlertMessageDto,
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: Record<string, unknown> }) =>
      (obj.alert_message as AlertMessageDto) || null,
  )
  alertMessage: AlertMessageDto | null = null;

  @ApiProperty({
    description: 'Alert Time (ISO 8601)',
    example: '2025-01-06T14:40:16+08:00',
  })
  @Expose()
  @Transform(({ obj }: { obj: Record<string, unknown> }) => {
    const value =
      (obj.trigger_time as Date | string) || (obj.alertTime as Date | string);
    if (!value) return null;
    if (value instanceof Date) {
      const date = value;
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
    return value;
  })
  alertTime: string | null;

  @ApiPropertyOptional({
    description:
      'Alert value. When alertType is 1, 2, 5, or 7, it is not empty.',
    example: 40.0,
    type: Number,
    nullable: true,
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: Record<string, unknown> }) =>
      (obj.alertNum as number | undefined) ??
      (obj.alert_num as number | undefined) ??
      null,
  )
  alertNum: number | null = null;

  @ApiPropertyOptional({
    description: 'Optional fields',
    type: AlertMetadataDto,
    nullable: true,
  })
  @Expose()
  @Transform(() => null)
  metadata: AlertMetadataDto | null = null;

  // Excluded fields
  @Exclude()
  id: string;

  @Exclude()
  event_id: string;

  @Exclude()
  event_types: string[];

  @Exclude()
  trigger_time: Date | string;

  @Exclude()
  sn: string;

  @Exclude()
  company_code: string;

  @Exclude()
  timestamp: Date | string;
}
