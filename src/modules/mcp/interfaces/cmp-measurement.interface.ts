/**
 * CMP Measurement interfaces
 * Format for pushing measurements data to CMP API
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
