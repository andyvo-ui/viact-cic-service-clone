import {
  McpDevice,
  McpDeviceDelete,
  McpDeviceUpdate,
} from './mcp-device.interface';

export interface McpDeviceMapper<TSource> {
  toCreate(source: TSource): McpDevice[];
  toUpdate(source: TSource): McpDeviceUpdate[];
  toDelete(source: TSource): McpDeviceDelete[];
}
