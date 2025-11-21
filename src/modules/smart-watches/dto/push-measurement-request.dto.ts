import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsNumber,
  IsISO8601,
  IsArray,
  ValidateNested,
  IsEnum,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Measurement Type Enum for push request
 */
export enum PushMeasurementType {
  HEART_RATE = 'heartRate',
  TEMPERATURE = 'temperature',
  SYSTOLIC = 'systolic',
  DIASTOLIC = 'diastolic',
  BATTERY = 'battery',
  SIGNAL_STRENGTH = 'signalStrength',
  LOCATION = 'location',
  ONLINE_STATUS = 'onlineStatus',
}

/**
 * Data Type Enum for push request
 */
export enum PushDataType {
  STRING = 'String',
  NUMBER = 'number',
  INTEGER = 'Integer',
}

/**
 * Measurement Item DTO for push request
 */
export class PushMeasurementItemDto {
  @ApiProperty({
    description: 'Measurement type',
    enum: PushMeasurementType,
    example: 'heartRate',
  })
  @IsNotEmpty()
  @IsEnum(PushMeasurementType)
  type: PushMeasurementType;

  @ApiProperty({
    description: 'The format to which the data needs to be converted',
    enum: PushDataType,
    example: 'number',
  })
  @IsNotEmpty()
  @IsEnum(PushDataType)
  dataType: PushDataType;

  @ApiProperty({
    description:
      'Measurement value, The data is transmitted in string form and then converted by dataType',
    example: '150',
  })
  @IsNotEmpty()
  @IsString()
  value: string;

  @ApiProperty({
    description: 'The unit of value',
    example: 'bpm',
  })
  @IsNotEmpty()
  @IsString()
  unit: string;
}

/**
 * Metadata DTO for push request
 */
export class PushMeasurementMetadataDto {
  @ApiPropertyOptional({
    description: 'Coordinate system (WGS-84/ HK1980)',
    example: 'WGS-84',
  })
  @IsOptional()
  @IsString()
  coordinateSystem?: string;

  @ApiPropertyOptional({
    description: "Worker's region ID",
    example: '4390490323',
  })
  @IsOptional()
  @IsString()
  zoneId?: string;
}

/**
 * Push Measurement Request DTO
 * Format for pushing measurements data to CMP vendor API
 */
export class PushMeasurementRequestDto {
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
    example: 'SN-8655078237',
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
    description: 'Array of measurements',
    type: [PushMeasurementItemDto],
  })
  @IsNotEmpty()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PushMeasurementItemDto)
  measurement: PushMeasurementItemDto[];

  @ApiPropertyOptional({
    description: 'Metadata',
    type: PushMeasurementMetadataDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => PushMeasurementMetadataDto)
  metadata?: PushMeasurementMetadataDto;
}
