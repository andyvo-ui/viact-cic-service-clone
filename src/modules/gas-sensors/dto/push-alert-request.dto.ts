import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsNumber,
  IsISO8601,
  IsInt,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Alert types for CIC API HW-GD-003
 * Based on documentation
 */
export enum PushAlertType {
  HUMIDITY_ALERT = 'humidity',
  TEMPERATURE_ALERT = 'temperature',
  CO_ALERT = 'co',
  CO2_ALERT = 'co2',
  O2_ALERT = 'o2',
  HCHO_ALERT = 'hcho',
  TVOC_ALERT = 'tvoc',
  PM2_ALERT = 'pm25',
  PM10_ALERT = 'pm10',
  H2S_ALERT = 'h2s',
  CH4_ALERT = 'ch4',
  ILLUMINANCE_ALERT = 'illuminance',
  OTHERS = 'others',
}

/**
 * Alert levels for CIC API HW-GD-003
 */
export enum PushAlertLevel {
  NOTIFICATION = 0,
  MAJOR = 1,
  CRITICAL = 2,
}

/**
 * Alert message DTO (multilingual)
 */
export class PushAlertMessageDto {
  @ApiProperty({
    description: 'Alert message in English (Hong Kong)',
    example: 'H2S Alert',
  })
  @IsNotEmpty()
  @IsString()
  'en-HK': string;

  @ApiProperty({
    description: 'Alert message in Traditional Chinese (Hong Kong)',
    example: '硫化氫警報',
  })
  @IsNotEmpty()
  @IsString()
  'zh-HK': string;

  @ApiProperty({
    description: 'Alert message in Simplified Chinese',
    example: '硫化氢警报',
  })
  @IsNotEmpty()
  @IsString()
  'zh-CN': string;
}

/**
 * Notify recipient DTO
 */
export class NotifyRecipientDto {
  @ApiPropertyOptional({
    description: 'Staff ID',
    example: '5743763',
  })
  @IsOptional()
  @IsString()
  StaffID?: string;

  @ApiPropertyOptional({
    description: 'Recipient name',
    example: 'Mike',
  })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({
    description: 'Recipient phone',
    example: '65460369',
  })
  @IsOptional()
  @IsString()
  phone?: string;
}

/**
 * Alert metadata DTO
 */
export class PushAlertMetadataDto {
  @ApiPropertyOptional({
    description: 'Notify recipient information',
    type: NotifyRecipientDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => NotifyRecipientDto)
  notifyRecipient?: NotifyRecipientDto;
}

/**
 * Push Alert Request DTO
 * Format for pushing alerts data to CMP vendor API
 * Based on CIC API specification HW-GD-003
 *
 * Mapping from gas_meter_alert_events + gas_meter_events:
 * - alert.company_code → siteId
 * - event.sn → deviceSn
 * - device.name → deviceName (from gas_meter_devices if available)
 * - event.date_last_seen_utc → pushTime
 * - alert.id → alertId
 * - alert.level → alertLevel (mapped: 1→1 Major, >=2→2 Critical, else→0)
 * - alert.messages → alertType (parsed from array like "['h2s']")
 * - alertType → alertMessage (generated multilingual messages)
 * - alert.created_at → alertTime
 * - event.*_reading → alertNum (based on message type)
 * - alert.break_rule_operator + break_rule_value → thresholdMax/thresholdMin
 */
export class PushAlertRequestDto {
  @ApiProperty({
    description: 'Site ID, either cicSiteId or siteId is required',
    example: '1696483888072',
  })
  @IsNotEmpty()
  @IsString()
  siteId: string;

  @ApiPropertyOptional({
    description: 'cicSiteId, either cicSiteId or siteId is required',
    example: 54458493849,
    type: Number,
  })
  @IsOptional()
  @IsNumber()
  cicSiteId?: number;

  @ApiProperty({
    description: 'Device SN',
    example: 'ac0003a0456',
  })
  @IsNotEmpty()
  @IsString()
  deviceSn: string;

  @ApiProperty({
    description: 'Device Name',
    example: 'ADT33',
  })
  @IsNotEmpty()
  @IsString()
  deviceName: string;

  @ApiProperty({
    description: 'Push Time (ISO 8601)',
    example: '2025-01-05T05:15:37+08:00',
  })
  @IsNotEmpty()
  @IsISO8601()
  pushTime: string;

  @ApiProperty({
    description: 'Alert ID (unique)',
    example: '4304984343',
  })
  @IsNotEmpty()
  @IsString()
  alertId: string;

  @ApiProperty({
    description: 'Alert Level: 0=Notification, 1=Major, 2=Critical',
    example: 0,
    enum: PushAlertLevel,
  })
  @IsNotEmpty()
  @IsInt()
  alertLevel: number;

  @ApiProperty({
    description: 'Alert Type',
    example: 'h2s',
    enum: PushAlertType,
  })
  @IsNotEmpty()
  @IsString()
  alertType: string;

  @ApiProperty({
    description: 'Alert Message (multilingual)',
    type: PushAlertMessageDto,
  })
  @IsNotEmpty()
  @ValidateNested()
  @Type(() => PushAlertMessageDto)
  alertMessage: PushAlertMessageDto;

  @ApiProperty({
    description: 'Alert Time (ISO 8601)',
    example: '2025-01-05T05:15:37+08:00',
  })
  @IsNotEmpty()
  @IsISO8601()
  alertTime: string;

  @ApiProperty({
    description: 'Alert numerical value (the reading that triggered the alert)',
    example: 296,
  })
  @IsNotEmpty()
  @IsNumber()
  alertNum: number;

  @ApiProperty({
    description: 'Threshold upper limit',
    example: 250,
  })
  @IsNotEmpty()
  @IsNumber()
  thresholdMax: number;

  @ApiProperty({
    description: 'Threshold lower limit',
    example: 50,
  })
  @IsNotEmpty()
  @IsNumber()
  thresholdMin: number;

  @ApiPropertyOptional({
    description: 'Metadata containing notify recipient',
    type: PushAlertMetadataDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => PushAlertMetadataDto)
  metadata?: PushAlertMetadataDto;
}

/**
 * Mapping from message string to alert type
 */
export const MESSAGE_TO_ALERT_TYPE: Record<string, PushAlertType> = {
  humidity: PushAlertType.HUMIDITY_ALERT,
  temperature: PushAlertType.TEMPERATURE_ALERT,
  co: PushAlertType.CO_ALERT,
  co2: PushAlertType.CO2_ALERT,
  o2: PushAlertType.O2_ALERT,
  hcho: PushAlertType.HCHO_ALERT,
  ch2o: PushAlertType.HCHO_ALERT,
  tvoc: PushAlertType.TVOC_ALERT,
  pm25: PushAlertType.PM2_ALERT,
  pm2: PushAlertType.PM2_ALERT,
  pm10: PushAlertType.PM10_ALERT,
  h2s: PushAlertType.H2S_ALERT,
  ch4: PushAlertType.CH4_ALERT,
  lel: PushAlertType.CH4_ALERT,
  illuminance: PushAlertType.ILLUMINANCE_ALERT,
};

/**
 * Mapping from alert type to reading field name
 */
export const ALERT_TYPE_TO_READING_FIELD: Record<PushAlertType, string> = {
  [PushAlertType.HUMIDITY_ALERT]: 'humidity_reading',
  [PushAlertType.TEMPERATURE_ALERT]: 'temperature_reading',
  [PushAlertType.CO_ALERT]: 'co_reading',
  [PushAlertType.CO2_ALERT]: 'co2_reading',
  [PushAlertType.O2_ALERT]: 'o2_reading',
  [PushAlertType.HCHO_ALERT]: 'ch2o_reading',
  [PushAlertType.TVOC_ALERT]: 'tvoc_reading',
  [PushAlertType.PM2_ALERT]: 'pm25_reading',
  [PushAlertType.PM10_ALERT]: 'pm10_reading',
  [PushAlertType.H2S_ALERT]: 'h2s_reading',
  [PushAlertType.CH4_ALERT]: 'ch4_reading',
  [PushAlertType.ILLUMINANCE_ALERT]: 'illuminance_reading',
  [PushAlertType.OTHERS]: '',
};

/**
 * Mapping from alert type to multilingual messages
 */
export const ALERT_TYPE_TO_MESSAGE: Record<PushAlertType, PushAlertMessageDto> =
  {
    [PushAlertType.HUMIDITY_ALERT]: {
      'en-HK': 'Humidity Alert',
      'zh-HK': '濕度警報',
      'zh-CN': '湿度警报',
    },
    [PushAlertType.TEMPERATURE_ALERT]: {
      'en-HK': 'Temperature Alert',
      'zh-HK': '溫度警報',
      'zh-CN': '温度警报',
    },
    [PushAlertType.CO_ALERT]: {
      'en-HK': 'CO Alert',
      'zh-HK': '一氧化碳警報',
      'zh-CN': '一氧化碳警报',
    },
    [PushAlertType.CO2_ALERT]: {
      'en-HK': 'CO2 Alert',
      'zh-HK': '二氧化碳警報',
      'zh-CN': '二氧化碳警报',
    },
    [PushAlertType.O2_ALERT]: {
      'en-HK': 'O2 Alert',
      'zh-HK': '氧氣警報',
      'zh-CN': '氧气警报',
    },
    [PushAlertType.HCHO_ALERT]: {
      'en-HK': 'HCHO Alert',
      'zh-HK': '甲醛警報',
      'zh-CN': '甲醛警报',
    },
    [PushAlertType.TVOC_ALERT]: {
      'en-HK': 'TVOC Alert',
      'zh-HK': '揮發性有機物警報',
      'zh-CN': '挥发性有机物警报',
    },
    [PushAlertType.PM2_ALERT]: {
      'en-HK': 'PM2.5 Alert',
      'zh-HK': 'PM2.5警報',
      'zh-CN': 'PM2.5警报',
    },
    [PushAlertType.PM10_ALERT]: {
      'en-HK': 'PM10 Alert',
      'zh-HK': 'PM10警報',
      'zh-CN': 'PM10警报',
    },
    [PushAlertType.H2S_ALERT]: {
      'en-HK': 'H2S Alert',
      'zh-HK': '硫化氫警報',
      'zh-CN': '硫化氢警报',
    },
    [PushAlertType.CH4_ALERT]: {
      'en-HK': 'CH4/LEL Alert',
      'zh-HK': '甲烷/可燃氣體警報',
      'zh-CN': '甲烷/可燃气体警报',
    },
    [PushAlertType.ILLUMINANCE_ALERT]: {
      'en-HK': 'Illuminance Alert',
      'zh-HK': '光照警報',
      'zh-CN': '光照警报',
    },
    [PushAlertType.OTHERS]: {
      'en-HK': 'Other Alert',
      'zh-HK': '其他警報',
      'zh-CN': '其他警报',
    },
  };
