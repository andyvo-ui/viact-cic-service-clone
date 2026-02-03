import {
  McpDevice,
  McpDeviceDelete,
  McpDeviceUpdate,
} from '../../mcp/interfaces/mcp-device.interface';

export interface McpSmartMonitoringWorker extends Record<string, unknown> {
  workerId: string;
  workerName: string;
  phone: string;
}

export interface McpSmartMonitoringDevice extends McpDevice {
  worker: McpSmartMonitoringWorker;
}

export interface McpSmartMonitoringDeviceUpdate extends McpDeviceUpdate {
  worker: McpSmartMonitoringWorker;
}

export type McpSmartMonitoringDeviceDelete = McpDeviceDelete;
