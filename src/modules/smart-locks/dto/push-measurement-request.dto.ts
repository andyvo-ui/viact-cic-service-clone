import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsNumber,
  IsISO8601,
  IsEnum,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Measurement Type Enum for push request
 * For smart locks, only "event" type is supported
 */
export enum PushMeasurementType {
  EVENT = 'event',
}

/**
 * Data Type Enum for push request
 */
export enum PushDataType {
  STRING = 'String',
  NUMBER = 'Number',
  INTEGER = 'Integer',
}

/**
 * Measurement Item DTO for push request
 * For smart locks, measurement type is always "event" with value "open" or "close"
 */
export class PushMeasurementItemDto {
  @ApiProperty({
    description: 'Measurement type (always "event" for smart locks)',
    enum: PushMeasurementType,
    example: 'event',
  })
  @IsNotEmpty()
  @IsEnum(PushMeasurementType)
  type: PushMeasurementType;

  @ApiProperty({
    description: 'The format to which the data needs to be converted',
    enum: PushDataType,
    example: 'String',
  })
  @IsNotEmpty()
  @IsEnum(PushDataType)
  dataType: PushDataType;

  @ApiProperty({
    description:
      'Measurement value, The data is transmitted in string form and then converted by dataType, when type is event, the value is open/close',
    example: 'open',
  })
  @IsNotEmpty()
  @IsString()
  value: string;

  @ApiProperty({
    description: 'The unit of value',
    example: '',
  })
  @IsString()
  unit: string;
}

/**
 * Metadata DTO for push request
 * Note: operatorName is not available from card field, so metadata is optional
 */
export class PushMeasurementMetadataDto {
  @ApiPropertyOptional({
    description:
      'The operator name (not available from card field, always null)',
    example: null,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  operatorName?: string | null;
}

/**
 * Push Measurement Request DTO
 * Format for pushing measurements data to CMP vendor API
 * Based on CIC documentation: 19.2HW-ELK-002 Push measurements data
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
    example: '791405004873',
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
    description: 'Measurement object',
    type: PushMeasurementItemDto,
  })
  @IsNotEmpty()
  @ValidateNested()
  @Type(() => PushMeasurementItemDto)
  measurement: PushMeasurementItemDto;

  @ApiPropertyOptional({
    description: 'Metadata with operator name',
    type: PushMeasurementMetadataDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => PushMeasurementMetadataDto)
  metadata?: PushMeasurementMetadataDto;
}
