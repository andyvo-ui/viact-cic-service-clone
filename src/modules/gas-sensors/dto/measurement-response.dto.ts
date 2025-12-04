import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  MeasurementType,
  MeasurementDataType,
} from '../constants/measurement-type.constant';

/**
 * Measurement DTO
 * Based on CIC API specification HW-GD-007
 *
 * Mapping from ClickHouse gas_meter_events:
 * - type: determined by the field name (h2s_reading → "h2s", co_reading → "co", etc.)
 * - dataType: "Number" for numeric readings, "String" for onlineStatus
 * - value: the actual reading value as string
 * - unit: determined by measurement type (see MEASUREMENT_UNITS constant)
 */
export class MeasurementDto {
  @ApiProperty({
    description: 'Measurement type',
    example: 'temperature',
    enum: MeasurementType,
  })
  type: string;

  @ApiProperty({
    description: 'Data type format',
    example: 'Number',
    enum: MeasurementDataType,
  })
  dataType: string;

  @ApiProperty({
    description: 'Measurement value as string',
    example: '25.5',
  })
  value: string;

  @ApiProperty({
    description: 'Unit of measurement',
    example: '°C',
  })
  unit: string;
}

/**
 * Measurement Response Item DTO
 * Based on CIC API specification HW-GD-007
 *
 * Full mapping from ClickHouse gas_meter_events table:
 * ┌─────────────────────────┬──────────────────────────────────────────────┐
 * │ ClickHouse Field        │ CIC Response Field                           │
 * ├─────────────────────────┼──────────────────────────────────────────────┤
 * │ company_code            │ siteId                                       │
 * │ (not available)         │ cicSiteId → null                             │
 * │ sn                      │ deviceSn                                     │
 * │ date_last_seen_utc      │ pushTime (ISO 8601 with timezone)            │
 * │ h2s_reading             │ measurement.type = "h2s", unit = "ppm"       │
 * │ co_reading              │ measurement.type = "co", unit = "ppm"        │
 * │ o2_reading              │ measurement.type = "o2", unit = "%"          │
 * │ lel_reading             │ measurement.type = "lel", unit = "%LEL"      │
 * │ ch4_reading             │ measurement.type = "ch4", unit = "%LEL"      │
 * │ co2_reading             │ measurement.type = "co2", unit = "ppm"       │
 * │ pm25_reading            │ measurement.type = "pm25", unit = "µg/m³"    │
 * │ temperature_reading     │ measurement.type = "temperature", unit = "°C"│
 * │ humidity_reading        │ measurement.type = "Humidity", unit = "%"    │
 * │ offline_reading         │ measurement.type = "onlineStatus"            │
 * │                         │   value = "yes" if offline_reading == 0      │
 * │                         │   value = "no" if offline_reading > 0        │
 * │ ch2o_reading            │ (not mapped - no CIC equivalent)             │
 * │ so2_reading             │ (not mapped - no CIC equivalent)             │
 * │ latitude, longitude     │ (not used in measurements response)          │
 * │ source, lel_m_reading   │ (not mapped)                                 │
 * └─────────────────────────┴──────────────────────────────────────────────┘
 */
export class MeasurementResponseItemDto {
  @ApiProperty({
    description: 'Site ID (from company_code)',
    example: '1693279120646',
  })
  siteId: string;

  @ApiPropertyOptional({
    description: 'cicSiteId (not available in current data)',
    example: 438493849,
    nullable: true,
  })
  cicSiteId: number | null;

  @ApiProperty({
    description: 'Device SN (from sn field)',
    example: 'SN-8655078237',
  })
  deviceSn: string;

  @ApiProperty({
    description: 'Push Time in ISO 8601 format (from date_last_seen_utc)',
    example: '2025-01-06T14:40:16+08:00',
  })
  pushTime: string | null;

  @ApiProperty({
    description: 'Measurement data (mapped from *_reading fields)',
    type: MeasurementDto,
  })
  measurement: MeasurementDto;
}
