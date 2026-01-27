import {
  McpSoftware,
  McpSoftwareUpdate,
  McpSoftwareDelete,
} from './mcp-software.interface';

/**
 * Software Mapper Interface
 * Similar to McpDeviceMapper but for software-based systems
 *
 * Used by modules like digitalized-tracking-system that don't have
 * physical IoT devices but have software/data management systems
 */
export interface McpSoftwareMapper<TSource> {
  /**
   * Map source data to MCP Software format for CREATE operation
   * @param source Source entity (e.g., Inventory, or array of entities)
   * @returns Array of MCP Software objects
   */
  toCreate(source: TSource): Promise<McpSoftware[]>;

  /**
   * Map source data to MCP Software format for UPDATE operation
   * @param source Source entity (e.g., Inventory, or array of entities)
   * @returns Array of MCP Software Update objects
   */
  toUpdate(source: TSource): Promise<McpSoftwareUpdate[]>;

  /**
   * Map source data to MCP Software format for DELETE operation
   * @param source Source entity (e.g., Inventory, or array of entities)
   * @returns Array of MCP Software Delete objects
   */
  toDelete(source: TSource): Promise<McpSoftwareDelete[]>;
}
