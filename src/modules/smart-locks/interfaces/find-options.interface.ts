/**
 * Options interface for finding devices
 */
export interface FindDevicesOptions {
  pageNum?: number;
  pageSize?: number;
  siteId?: string;
  cicSiteId?: number;
}

/**
 * Options interface for finding measurements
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
 * Options interface for finding alerts
 */
export interface FindAlertsOptions {
  pageNum?: number;
  pageSize?: number;
  startTime?: string;
  endTime?: string;
  siteId?: string;
  cicSiteId?: number;
  deviceSn?: string;
}
