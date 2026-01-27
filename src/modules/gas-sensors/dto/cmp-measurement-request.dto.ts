/**
 * CMP Measurement Request DTO
 * Format for pushing measurements data to CMP API
 * Based on the new CMP measurement API format
 *
 * Structure:
 * - Array of measurement group objects
 * - Each group contains device info and an array of measurements
 * - Measurements are grouped by device (sn + company_code)
 */
export interface CmpMeasurementMetricDto {
  metricType: string;
  dataType: 'number' | 'string' | 'integer' | 'boolean' | 'object';
  value: number | string | boolean | object;
  unit: string;
  observedAt: string;
}

export interface CmpMeasurementRequestDto {
  category4S: string;
  siteId: string;
  cicSiteId?: number;
  deviceSn: string;
  pushAt: string;
  measurements: CmpMeasurementMetricDto[];
}

/**
 * Field mapping configuration for known measurement fields
 * Supports both direct mapping and custom transformers
 */
export interface FieldMappingConfig {
  metricType: string;
  unit: string;
  dataType: 'number' | 'string' | 'integer' | 'boolean' | 'object';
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
export const CMP_MEASUREMENT_FIELD_MAP: Record<
  string,
  FieldMappingConfig
> = {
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
    metricType: 'oxygen',
    unit: '%',
    dataType: 'number',
  },
  lel_reading: {
    metricType: 'lel',
    unit: '%LEL',
    dataType: 'number',
  },
  ch4_reading: {
    metricType: 'ch4',
    unit: '%LEL',
    dataType: 'number',
  },
  co2_reading: {
    metricType: 'co2',
    unit: 'ppm',
    dataType: 'number',
  },
  pm25_reading: {
    metricType: 'pm25',
    unit: 'µg/m³',
    dataType: 'number',
  },
  temperature_reading: {
    metricType: 'temperature',
    unit: 'Cel',
    dataType: 'number',
  },
  humidity_reading: {
    metricType: 'humidity',
    unit: '%',
    dataType: 'number',
  },
  // Special field: offline_reading -> onlineStatus (boolean)
  offline_reading: {
    metricType: 'onlineStatus',
    unit: 'ms',
    dataType: 'boolean',
    transformer: (value: number) => Number(value) === 0,
  },
  // Additional fields that may exist but not yet in standard mapping
  ch2o_reading: {
    metricType: 'ch2o',
    unit: 'ppm',
    dataType: 'number',
  },
  so2_reading: {
    metricType: 'so2',
    unit: 'ppm',
    dataType: 'number',
  },
  lel_m_reading: {
    metricType: 'lel_m',
    unit: '%LEL',
    dataType: 'number',
  },
};

/**
 * Default mapping for unknown *_reading fields
 * Used as fallback for fields not explicitly defined in CMP_MEASUREMENT_FIELD_MAP
 */
export const DEFAULT_READING_FIELD_CONFIG: Omit<
  FieldMappingConfig,
  'metricType'
> = {
  unit: '',
  dataType: 'number',
};

/**
 * Fields to exclude from automatic measurement extraction
 */
export const EXCLUDED_EXTRACTION_FIELDS = new Set([
  'id',
  'date_last_seen_utc',
  'sn',
  'company_code',
  'source',
  'latitude',
  'longitude', // Handled separately as composite location field
]);
