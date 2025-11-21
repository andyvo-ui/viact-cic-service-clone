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
 * Maps to API alertType values (1-11)
 */
export enum PushAlertType {
  ABNORMAL_BLOOD_PRESSURE = 1,
  ABNORMAL_BODY_TEMPERATURE = 2,
  FALL_DETECTION = 3,
  STANDSTILL_IDLING = 4,
  ABNORMAL_HEARTBEAT = 5,
  WORKER_MISSING = 6,
  LOW_BATTERY = 7,
  CROWD_DENSITY = 8,
  RESTRICTED_AREA_INTRUSION = 9,
  SOS = 10,
  OTHERS = 11,
}

/**
 * Alert Level Enum for push request
 */
export enum PushAlertLevel {
  NOTIFICATION = 0,
  MAJOR = 1,
  CRITICAL = 2,
}

/**
 * Alert Message DTO for push request (Multi-language)
 */
export class PushAlertMessageDto {
  @ApiProperty({
    description: 'Alert message in Simplified Chinese (China)',
    example: '异常体温',
  })
  @IsNotEmpty()
  @IsString()
  'zh-CN': string;

  @ApiProperty({
    description: 'Alert message in Traditional Chinese (Hong Kong)',
    example: '異常體溫',
  })
  @IsNotEmpty()
  @IsString()
  'zh-HK': string;

  @ApiProperty({
    description: 'Alert message in English (Hong Kong)',
    example: 'Abnormal body temperature',
  })
  @IsNotEmpty()
  @IsString()
  'en-HK': string;
}

/**
 * Notify Recipient DTO for push request
 */
export class PushNotifyRecipientDto {
  @ApiPropertyOptional({
    description: "Notify Recipient's name",
    example: 'Mike',
  })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({
    description: "Notify Recipient's phone number",
    example: '65460369',
  })
  @IsOptional()
  @IsString()
  phone?: string;
}

/**
 * Metadata DTO for push alert request
 */
export class PushAlertMetadataDto {
  @ApiPropertyOptional({
    description: 'Notify Recipient (name, phone)',
    type: PushNotifyRecipientDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => PushNotifyRecipientDto)
  notifyRecipient?: PushNotifyRecipientDto;
}

/**
 * Push Alert Request DTO
 * Format for pushing alerts data to CMP vendor API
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
    example: 594958493849,
    type: Number,
  })
  @IsOptional()
  @IsNumber()
  cicSiteId?: number;

  @ApiProperty({
    description: 'Device SN',
    example: '868655077658237',
  })
  @IsNotEmpty()
  @IsString()
  deviceSn: string;

  @ApiProperty({
    description: 'Push Time (ISO 8601)',
    example: '2025-01-06T14:40:16+08:00',
  })
  @IsNotEmpty()
  @IsISO8601()
  pushTime: string;

  @ApiProperty({
    description: 'The unique number of the alert',
    example: '30284930284',
  })
  @IsNotEmpty()
  @IsString()
  alertId: string;

  @ApiProperty({
    description: 'Alert Type',
    enum: PushAlertType,
    example: 2,
  })
  @IsNotEmpty()
  @IsNumber()
  @Min(1)
  @Max(11)
  alertType: PushAlertType;

  @ApiProperty({
    description: 'Alert Level (default 0)',
    enum: PushAlertLevel,
    example: 0,
  })
  @IsNotEmpty()
  @IsNumber()
  @Min(0)
  @Max(2)
  alertLevel: PushAlertLevel;

  @ApiProperty({
    description: 'Alert Message Object',
    type: PushAlertMessageDto,
  })
  @IsNotEmpty()
  @ValidateNested()
  @Type(() => PushAlertMessageDto)
  alertMessage: PushAlertMessageDto;

  @ApiProperty({
    description: 'Alert Time (ISO 8601)',
    example: '2025-01-06T14:40:16+08:00',
  })
  @IsNotEmpty()
  @IsISO8601()
  alertTime: string;

  @ApiPropertyOptional({
    description:
      'Alert value. When alertType is 1, 2, 5, or 7, it is not empty.',
    example: 40,
    type: Number,
  })
  @IsOptional()
  @IsNumber()
  alertNum?: number;

  @ApiPropertyOptional({
    description: 'Optional fields',
    type: PushAlertMetadataDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => PushAlertMetadataDto)
  metadata?: PushAlertMetadataDto;
}
