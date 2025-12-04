/**
 * Options for finding/querying gas sensor data
 * Used by GasSensorsService methods
 */

/**
 * Options for finding gas sensor devices
 * Used by findAllPaginated method
 */
export interface FindDevicesOptions {
  pageNum?: number;
  pageSize?: number;
  siteId?: string;
  cicSiteId?: number;
}

/**
 * Options for finding gas sensor measurements
 * Used by findAllMeasurements method
 */
export interface FindMeasurementsOptions {
  pageNum?: number;
  pageSize?: number;
  startTime?: string;
  endTime?: string;
  siteId?: string;
  cicSiteId?: number;
  deviceSn?: string;
}

/**
 * Options for finding gas sensor alerts
 * Used by findAllAlerts method
 */
export interface FindAlertsOptions {
  pageNum?: number;
  pageSize?: number;
  startTime?: string;
  endTime?: string;
  siteId?: string;
  cicSiteId?: number;
  deviceSn?: string;
  alertType?: number;
}
