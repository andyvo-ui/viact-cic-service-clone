/**
 * CMP Measurement interfaces
 * Format for pushing measurements data to CMP API
 * Based on CIC SSSS API Framework Baseline v0.11 - Measurement-001
 *
 * Structure:
 * - Array of measurement group objects
 * - Each group contains device info and arrays of measurements
 * - Measurements are grouped by device (sn + company_code)
 *
 * Reference: CIC docs Page 70-73
 */
export interface CmpMeasurementMetricDto {
  metricType: string;
  dataType: 'number' | 'string' | 'integer' | 'boolean' | 'object';
  value: number | string | boolean | object;
  unit: string;
  observedAt: string;
}

/**
 * Additional properties for measurements
 * Optional fields that can be included based on category4S type
 * Examples:
 * - smart-monitoring-device: imageUrl, zoneId, coordinateSystem
 * - tower-crane: zoneId, coordinateSystem
 * - scaffold-coupler: locationDesc, remark
 */
export interface CmpMeasurementAdditionalProperties {
  imageUrl?: string;
  zoneId?: string;
  coordinateSystem?: string;
  locationDesc?: string;
  remark?: string;
  [key: string]: unknown; // Allow additional fields for extensibility
}

/**
 * CMP Measurement Request DTO
 * Format for pushing measurements data to CMP API
 *
 * According to CIC docs:
 * - Request body is an array of this DTO
 * - measurements: Required array of primary measurements
 * - additionalMeasurements: Optional array of additional measurements
 * - additionalProperties: Optional object for category-specific properties
 */
export interface CmpMeasurementRequestDto {
  category4S: string;
  siteId: string;
  cicSiteId?: number;
  deviceSn: string;
  pushAt: string;
  measurements: CmpMeasurementMetricDto[];
  additionalMeasurements?: CmpMeasurementMetricDto[];
  additionalProperties?: CmpMeasurementAdditionalProperties;
}
