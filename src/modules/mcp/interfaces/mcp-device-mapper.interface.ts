import {
  McpDevice,
  McpDeviceDelete,
  McpDeviceUpdate,
} from './mcp-device.interface';

export interface McpDeviceMapper<TSource> {
  toCreate(source: TSource): Promise<McpDevice[]>;
  toUpdate(source: TSource): Promise<McpDeviceUpdate[]>;
  toDelete(source: TSource): Promise<McpDeviceDelete[]>;
}
