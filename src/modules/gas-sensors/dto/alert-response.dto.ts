import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AlertType, AlertLevel } from '../constants/alert-type.constant';
import type { AlertMessage } from '../constants/alert-type.constant';

/**
 * Alert Message DTO (multi-language)
 * Based on CIC API specification HW-GD-008
 */
export class AlertMessageDto {
  @ApiProperty({
    description: 'Alert message in English (Hong Kong)',
    example: 'Humidity Alert',
  })
  'en-HK': string;

  @ApiProperty({
    description: 'Alert message in Traditional Chinese (Hong Kong)',
    example: '濕度警報',
  })
  'zh-HK': string;

  @ApiProperty({
    description: 'Alert message in Simplified Chinese',
    example: '湿度警报',
  })
  'zh-CN': string;
}

/**
 * Notify Recipient DTO
 */
export class NotifyRecipientDto {
  @ApiPropertyOptional({
    description: 'Staff ID',
    example: '5743763',
  })
  StaffID?: string;

  @ApiPropertyOptional({
    description: "Recipient's name",
    example: 'Mike',
  })
  name?: string;

  @ApiPropertyOptional({
    description: "Recipient's phone number",
    example: '65460369',
  })
  phone?: string;
}

/**
 * Alert Metadata DTO
 */
export class AlertMetadataDto {
  @ApiPropertyOptional({
    description: 'Notify recipient information',
    type: NotifyRecipientDto,
  })
  notifyRecipient?: NotifyRecipientDto;
}

/**
 * Alert Response Item DTO
 * Based on CIC API specification HW-GD-008
 *
 * Full mapping from ClickHouse tables:
 * ┌─────────────────────────────────┬──────────────────────────────────────────────┐
 * │ ClickHouse Field                │ CIC Response Field                           │
 * ├─────────────────────────────────┼──────────────────────────────────────────────┤
 * │ alert.company_code              │ siteId                                       │
 * │ (not available)                 │ cicSiteId → null                             │
 * │ event.sn                        │ deviceSn                                     │
 * │ (not available)                 │ deviceName → null                            │
 * │ event.date_last_seen_utc        │ pushTime (ISO 8601)                          │
 * │ alert.id                        │ alertId                                      │
 * │ alert.level                     │ alertLevel (0=Notification, 1=Major, 2=Critical)│
 * │ alert.messages                  │ alertType (parsed from ['pm25'] → 8, etc.)   │
 * │ (generated from alertType)      │ alertMessage ({ en-HK, zh-HK, zh-CN })       │
 * │ alert.created_at                │ alertTime (ISO 8601)                         │
 * │ event.*_reading                 │ alertNum (based on messages type)            │
 * │ alert.break_rule_value          │ thresholdMax (if operator is greaterThan)    │
 * │ alert.break_rule_value          │ thresholdMin (if operator is lessThan)       │
 * │ (not available)                 │ metadata → null                              │
 * └─────────────────────────────────┴──────────────────────────────────────────────┘
 *
 * break_rule_operator mapping:
 * - "greaterThan" or ">" → value goes to thresholdMax, thresholdMin = null
 * - "lessThan" or "<" → value goes to thresholdMin, thresholdMax = null
 */
export class AlertResponseItemDto {
  @ApiProperty({
    description: 'Site ID (from alert.company_code)',
    example: '1696483888072',
  })
  siteId: string;

  @ApiPropertyOptional({
    description: 'cicSiteId (not available in current data)',
    example: 54458493849,
    nullable: true,
  })
  cicSiteId: number | null;

  @ApiProperty({
    description: 'Device SN (from event.sn)',
    example: 'ac0003a0456',
  })
  deviceSn: string;

  @ApiPropertyOptional({
    description: 'Device Name (not available in current data)',
    example: 'ADT33',
    nullable: true,
  })
  deviceName: string | null;

  @ApiProperty({
    description: 'Push Time in ISO 8601 format (from event.date_last_seen_utc)',
    example: '2025-01-05T05:15:37+08:00',
  })
  pushTime: string | null;

  @ApiProperty({
    description: 'Alert ID (from alert.id)',
    example: '4304984343',
  })
  alertId: string;

  @ApiProperty({
    description:
      'Alert Level (from alert.level): 0=Notification, 1=Major, 2=Critical',
    example: 0,
    enum: AlertLevel,
  })
  alertLevel: number;

  @ApiProperty({
    description: 'Alert Type CIC code (from alert.messages)',
    example: 'humidity-alert',
    enum: AlertType,
  })
  alertType: string;

  @ApiProperty({
    description:
      'Alert Message in multiple languages (generated from alertType)',
    type: AlertMessageDto,
  })
  alertMessage: AlertMessage;

  @ApiProperty({
    description: 'Alert Time in ISO 8601 format (from alert.created_at)',
    example: '2025-01-05T05:15:37+08:00',
  })
  alertTime: string | null;

  @ApiPropertyOptional({
    description: 'Alert value (from event.*_reading based on message type)',
    example: 296.0,
    nullable: true,
  })
  alertNum: number | null;

  @ApiPropertyOptional({
    description:
      'Threshold upper limit (from alert.break_rule_value when operator is greaterThan)',
    example: 250.0,
    nullable: true,
  })
  thresholdMax: number | null;

  @ApiPropertyOptional({
    description:
      'Threshold lower limit (from alert.break_rule_value when operator is lessThan)',
    example: 50.0,
    nullable: true,
  })
  thresholdMin: number | null;

  @ApiPropertyOptional({
    description: 'Metadata (not available in current data)',
    type: AlertMetadataDto,
    nullable: true,
  })
  metadata: AlertMetadataDto | null;
}
