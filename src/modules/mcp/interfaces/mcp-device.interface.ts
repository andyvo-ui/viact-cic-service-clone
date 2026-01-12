import { McpBaseData } from './mcp-alert.interface';

export interface McpDeviceProperties {
  deviceSn: string;
  deviceName?: string;
  connectionUri?: string;
  location?: string;
}

export interface McpDevice extends McpBaseData {
  pushAt: string;
  deviceProperties: McpDeviceProperties;
  worker?: Record<string, unknown>;
}

export interface McpDeviceUpdate extends McpBaseData {
  pushAt?: string;
  deviceProperties: Partial<McpDeviceProperties> & { deviceSn: string };
  worker?: Record<string, unknown>;
}

export interface McpDeviceDelete extends McpBaseData {
  deviceSn: string;
}
