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
}

export interface McpDevice extends McpBaseData {
  deviceSn: string; // Override to be required for devices
  pushAt: string;
  deviceProperties: McpDeviceProperties;
  worker?: Record<string, unknown>;
}

export interface McpDeviceUpdate extends McpBaseData {
  deviceSn: string; // Override to be required for devices
  pushAt?: string;
  deviceProperties: Partial<McpDeviceProperties> & { deviceSn: string };
  worker?: Record<string, unknown>;
}

export interface McpDeviceDelete extends McpBaseData {
  deviceSn: string; // Override to be required for devices
}
