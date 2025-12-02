import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsNumber,
  IsISO8601,
  ValidateNested,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Alert Type Enum for push request
 * Maps to API alertType values (1-9) for smart locks
 * Based on CIC documentation: 19.3HW-ELK-003
 */
export enum PushAlertType {
  LOW_BATTERY_POWER = 1, // Low battery power
  NOT_LOCKED_FOR_LONG_TIME = 2, // Not locked for a long time
  LOCK_ROD_ROPE_WIRE_DAMAGED = 3, // The lock rod/lock rope wire is damaged
  FAILED_TO_UNLOCK = 4, // Failed to unlock
  SHELL_DAMAGE = 5, // Shell damage
  LOCK_ROD_DAMAGED = 6, // The lock rod was damaged
  OPEN_COVER_MAIN_UNIT = 7, // Open the cover of the main unit
  MOTOR_ABNORMALITY = 8, // Motor abnormality
  OTHERS = 9, // others
}

/**
 * Alert Level Enum for push request
 */
export enum PushAlertLevel {
  NOTIFICATION = 0, // Notification
  MAJOR = 1, // Major
  CRITICAL = 2, // Critical
}

/**
 * Alert Message DTO for push request (Multi-language)
 */
export class PushAlertMessageDto {
  @ApiProperty({
    description: 'Alert message in Simplified Chinese (China)',
    example: '低电量',
  })
  @IsNotEmpty()
  @IsString()
  'zh-CN': string;

  @ApiProperty({
    description: 'Alert message in Traditional Chinese (Hong Kong)',
    example: '低電量',
  })
  @IsNotEmpty()
  @IsString()
  'zh-HK': string;

  @ApiPropertyOptional({
    description: 'Alert message in English (Hong Kong)',
    example: 'Low battery power',
  })
  @IsOptional()
  @IsString()
  'en-HK'?: string;
}

/**
 * Notify Recipient DTO for push request
 * Currently not available in database, always null
 */
export class PushNotifyRecipientDto {
  @ApiPropertyOptional({
    description: "Notify Recipient's name",
    example: 'Mike',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  name?: string | null;

  @ApiPropertyOptional({
    description: "Notify Recipient's phone number",
    example: '65460369',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  phone?: string | null;
}

/**
 * Metadata DTO for push alert request
 * Currently not available in database, notifyRecipient always null
 */
export class PushAlertMetadataDto {
  @ApiPropertyOptional({
    description: 'Notify Recipient (name, phone)',
    type: PushNotifyRecipientDto,
    nullable: true,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => PushNotifyRecipientDto)
  notifyRecipient?: PushNotifyRecipientDto | null;
}

/**
 * Push Alert Request DTO
 * Format for pushing alerts data to CMP vendor API
 * Based on CIC documentation: 19.3HW-ELK-003 Push alerts data
 */
export class PushAlertRequestDto {
  @ApiProperty({
    description: 'Site ID, either cicSiteId or siteId is required',
    example: '1693279120646',
  })
  @IsNotEmpty()
  @IsString()
  siteId: string;

  @ApiPropertyOptional({
    description: 'cicSiteId, either cicSiteId or siteId is required',
    example: 438493849,
    type: Number,
  })
  @IsOptional()
  @IsNumber()
  cicSiteId?: number;

  @ApiProperty({
    description: 'Device SN',
    example: '791405004873',
  })
  @IsNotEmpty()
  @IsString()
  deviceSn: string;

  @ApiProperty({
    description: 'Push Time (ISO 8601)',
    example: '2025-04-21T15:41:43+08:00',
  })
  @IsNotEmpty()
  @IsISO8601()
  pushTime: string;

  @ApiProperty({
    description: 'The unique number of the alert',
    example: '434803328403',
  })
  @IsNotEmpty()
  @IsString()
  alertId: string;

  @ApiProperty({
    description: 'Alert Level (0: Notification, 1: Major, 2: Critical)',
    example: 0,
  })
  @IsNotEmpty()
  @IsNumber()
  @Min(0)
  @Max(2)
  alertLevel: PushAlertLevel;

  @ApiProperty({
    description: 'Alert Time (ISO 8601)',
    example: '2025-04-21T15:41:43+08:00',
  })
  @IsNotEmpty()
  @IsISO8601()
  alertTime: string;

  @ApiProperty({
    description:
      'Type of alert (1: Low battery power, 2: Not locked for a long time, 3: The lock rod/lock rope wire is damaged, 4: Failed to unlock, 5: Shell damage, 6: The lock rod was damaged, 7: Open the cover of the main unit, 8: Motor abnormality, 9: others)',
    example: 1,
  })
  @IsNotEmpty()
  @IsNumber()
  @Min(1)
  @Max(9)
  alertType: PushAlertType;

  @ApiProperty({
    description: 'Alert Message Object (multi-language)',
    type: PushAlertMessageDto,
  })
  @IsNotEmpty()
  @ValidateNested()
  @Type(() => PushAlertMessageDto)
  alertMessage: PushAlertMessageDto;

  @ApiPropertyOptional({
    description: 'Metadata with notify recipient',
    type: PushAlertMetadataDto,
    nullable: true,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => PushAlertMetadataDto)
  metadata?: PushAlertMetadataDto | null;
}
