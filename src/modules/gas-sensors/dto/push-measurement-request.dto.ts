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
 * Measurement types supported by CIC API HW-GD-002
 * Based on documentation, these are the allowed values
 */
export enum PushMeasurementType {
  TEMPERATURE = 'temperature',
  O2 = 'o2',
  PM10 = 'pm10',
  PM25 = 'pm25',
  HUMIDITY = 'Humidity',
  H2S = 'h2s',
  CO = 'co',
  CO2 = 'co2',
  CH4 = 'ch4',
  LEL = 'lel',
  ILLUMINANCE = 'Illuminance',
  WIND_SPEED = 'windSpeed',
  ONLINE_STATUS = 'onlineStatus',
  LOCATION = 'location',
}

/**
 * Data types for measurement values
 */
export enum PushMeasurementDataType {
  STRING = 'String',
  NUMBER = 'Number',
  INTEGER = 'Integer',
}

/**
 * Measurement object DTO for push request
 * Based on CIC API specification HW-GD-002
 */
export class PushMeasurementObjectDto {
  @ApiProperty({
    description: 'Measurement type',
    example: 'h2s',
    enum: PushMeasurementType,
  })
  @IsNotEmpty()
  @IsEnum(PushMeasurementType)
  type: PushMeasurementType;

  @ApiProperty({
    description: 'Data type of the measurement value',
    example: 'Number',
    enum: PushMeasurementDataType,
  })
  @IsNotEmpty()
  @IsEnum(PushMeasurementDataType)
  dataType: PushMeasurementDataType;

  @ApiProperty({
    description: 'Measurement value (always transmitted as string)',
    example: '22.0',
  })
  @IsNotEmpty()
  @IsString()
  value: string;

  @ApiProperty({
    description: 'Unit of measurement',
    example: 'ppm',
  })
  @IsString()
  unit: string;
}

/**
 * Push Measurement Request DTO
 * Format for pushing measurements data to CMP vendor API
 * Based on CIC API specification HW-GD-002
 *
 * Mapping from gas_meter_events table:
 * - company_code → siteId
 * - sn → deviceSn
 * - date_last_seen_utc → pushTime
 * - h2s_reading → measurement (type: h2s, unit: ppm)
 * - co_reading → measurement (type: co, unit: ppm)
 * - o2_reading → measurement (type: o2, unit: %)
 * - lel_reading → measurement (type: lel, unit: %LEL)
 * - ch4_reading → measurement (type: ch4, unit: %LEL)
 * - co2_reading → measurement (type: co2, unit: ppm)
 * - pm25_reading → measurement (type: pm25, unit: µg/m³)
 * - temperature_reading → measurement (type: temperature, unit: °C)
 * - humidity_reading → measurement (type: Humidity, unit: %)
 * - offline_reading → measurement (type: onlineStatus, unit: '')
 * - latitude/longitude → measurement (type: location, unit: °)
 *
 * Note: Each measurement type is sent as a separate item in the array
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
    description: 'Measurement data',
    type: PushMeasurementObjectDto,
  })
  @IsNotEmpty()
  @ValidateNested()
  @Type(() => PushMeasurementObjectDto)
  measurement: PushMeasurementObjectDto;
}

/**
 * Mapping from gas_meter_events field to CIC measurement type and unit
 */
export const MEASUREMENT_FIELD_MAP: Record<
  string,
  { type: PushMeasurementType; unit: string; dataType: PushMeasurementDataType }
> = {
  h2s_reading: {
    type: PushMeasurementType.H2S,
    unit: 'ppm',
    dataType: PushMeasurementDataType.NUMBER,
  },
  co_reading: {
    type: PushMeasurementType.CO,
    unit: 'ppm',
    dataType: PushMeasurementDataType.NUMBER,
  },
  o2_reading: {
    type: PushMeasurementType.O2,
    unit: '%',
    dataType: PushMeasurementDataType.NUMBER,
  },
  lel_reading: {
    type: PushMeasurementType.LEL,
    unit: '%LEL',
    dataType: PushMeasurementDataType.NUMBER,
  },
  ch4_reading: {
    type: PushMeasurementType.CH4,
    unit: '%LEL',
    dataType: PushMeasurementDataType.NUMBER,
  },
  co2_reading: {
    type: PushMeasurementType.CO2,
    unit: 'ppm',
    dataType: PushMeasurementDataType.NUMBER,
  },
  pm25_reading: {
    type: PushMeasurementType.PM25,
    unit: 'µg/m³',
    dataType: PushMeasurementDataType.NUMBER,
  },
  temperature_reading: {
    type: PushMeasurementType.TEMPERATURE,
    unit: '°C',
    dataType: PushMeasurementDataType.NUMBER,
  },
  humidity_reading: {
    type: PushMeasurementType.HUMIDITY,
    unit: '%',
    dataType: PushMeasurementDataType.NUMBER,
  },
};
