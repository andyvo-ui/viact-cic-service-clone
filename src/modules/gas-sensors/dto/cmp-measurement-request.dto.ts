/**
 * Re-export CMP measurement types from MCP; gas-sensor-specific config remains here.
 */
export type {
  CmpMeasurementMetricDto,
  CmpMeasurementRequestDto,
} from '../../mcp/interfaces/cmp-measurement.interface';

/**
 * Field mapping configuration for known measurement fields
 * Supports both direct mapping and custom transformers
 */
export interface FieldMappingConfig {
  metricType: string;
  unit: string;
  dataType: 'number' | 'string' | 'integer' | 'boolean' | 'object';
  isAdditional?: boolean;
  /**
   * Optional transformer function to convert the raw value
   * If not provided, value is used as-is (with type conversion)
   */
  transformer?: (value: any, event: any) => any;
}

/**
 * Mapping from gas_meter_events field to CMP metricType, unit, and dataType
 * Add new fields here to support them automatically
 */
export const CMP_MEASUREMENT_FIELD_MAP: Record<string, FieldMappingConfig> = {
  h2s_reading: {
    metricType: 'h2s',
    unit: 'ppm',
    dataType: 'number',
  },
  co_reading: {
    metricType: 'co',
    unit: 'ppm',
    dataType: 'number',
  },
  o2_reading: {
    metricType: 'o2',
    unit: '%VOL',
    dataType: 'number',
  },
  lel_reading: {
    metricType: 'lel',
    unit: '%LEL',
    dataType: 'number',
  },
  ch4_reading: {
    metricType: 'ch4',
    unit: '%VOL',
    dataType: 'number',
  },
  co2_reading: {
    metricType: 'co2',
    unit: 'ppm',
    dataType: 'number',
  },
  pm10_reading: {
    metricType: 'pm10',
    unit: 'µg/m³',
    dataType: 'number',
  },
  pm25_reading: {
    metricType: 'pm25',
    unit: 'µg/m³',
    dataType: 'number',
  },
  temperature_reading: {
    metricType: 'temperature',
    unit: 'Cel (°C)',
    dataType: 'number',
  },
  humidity_reading: {
    metricType: 'humidity',
    unit: '%RH',
    dataType: 'number',
  },
  pm10: {
    metricType: 'pm10',
    unit: 'µg/m³',
    dataType: 'number',
  },
  windSpeed_reading: {
    metricType: 'windSpeed',
    unit: 'm/s',
    dataType: 'number',
  },
  illuminance_reading: {
    metricType: 'Illuminance',
    unit: 'lux',
    dataType: 'number',
    isAdditional: true,
  },
  // Special field: offline_reading -> onlineStatus (boolean)
  offline_reading: {
    metricType: 'onlineStatus',
    unit: '',
    dataType: 'boolean',
    transformer: (value: number) => Number(value) === 0,
  },
};
