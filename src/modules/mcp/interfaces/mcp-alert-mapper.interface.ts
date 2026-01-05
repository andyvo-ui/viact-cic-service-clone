import { McpAlert, McpAlertMedia, McpAlertUpdate } from './mcp-alert.interface';

export interface McpAlertMapper<TSource> {
  toAlert(source: TSource): McpAlert[];
  toAlertUpdate?(source: TSource): McpAlertUpdate[];
  toAlertMedia?(source: TSource): McpAlertMedia[];
}
