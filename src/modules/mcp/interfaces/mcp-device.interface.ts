import { CicDeviceCategory } from '../enums/device-category.enum';
import { McpBaseData } from './mcp-alert.interface';

export interface McpDeviceProperties {
  deviceSn: string;
  deviceName?: string;
  connectionUri?: string;
  location?: string;
  lockType?: number;
  locationType?: number;
  blnState?: number;
  longitude?: string;
  latitude?: string;
  description?: string;
  locationDesc?: string;
  remarks?: string;
  locationUrl?: string;
  planX?: string;
  planY?: string;
  // Scaffold-coupler specific fields
  expirationTime?: string;
  deviceType?: number;
  direction?: string;
}

export interface McpDevice extends McpBaseData {
  pushAt: string;
  deviceProperties: McpDeviceProperties;
  worker?: Record<string, unknown>;
  machineProperties?: Record<string, unknown>;
  additionalProperties?: Record<string, unknown>;
}

export interface McpDeviceUpdate extends McpBaseData {
  pushAt?: string;
  deviceProperties: Partial<McpDeviceProperties> & { deviceSn: string };
  worker?: Record<string, unknown>;
  additionalProperties?: Record<string, unknown>;
}

export interface McpDeviceDelete {
  deviceSn: string;
  siteId: string;
  category4S: CicDeviceCategory;
  cicSiteId?: number;
}
