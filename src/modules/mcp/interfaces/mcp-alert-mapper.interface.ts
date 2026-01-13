import { McpAlert, McpAlertMedia, McpAlertUpdate } from './mcp-alert.interface';

export interface McpAlertMapper<TSource> {
  toAlert(source: TSource): Promise<McpAlert[]>;
  toAlertUpdate?(source: TSource): Promise<McpAlertUpdate[]>;
  toAlertMedia?(source: TSource): Promise<McpAlertMedia[]>;
}
