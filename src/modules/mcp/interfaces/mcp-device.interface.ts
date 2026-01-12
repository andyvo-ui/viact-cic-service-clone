export interface McpDeviceProperties {
  deviceSn: string;
  deviceName?: string;
  connectionUri?: string;
  location?: string;
}

export interface McpDevice {
  category4S: string;
  siteId: string;
  cicSiteId?: number | string;
  pushAt: string;
  deviceProperties: McpDeviceProperties;
  worker?: Record<string, unknown>;
}

export interface McpDeviceUpdate {
  category4S: string;
  siteId: string;
  cicSiteId?: number | string;
  pushAt?: string;
  deviceProperties: Partial<McpDeviceProperties> & { deviceSn: string };
  worker?: Record<string, unknown>;
}

export interface McpDeviceDelete {
  siteId: string;
  deviceSn: string;
}
