import {
  McpSoftware,
  McpSoftwareDelete,
  McpSoftwareUpdate,
} from './mcp-software.interface';

/**
 * Mapper interface for transforming source data to MCP Software API format
 *
 * Example implementation for E-Permit:
 *
 * ```typescript
 * class EPermitMapper implements McpSoftwareMapper<SourceData> {
 *   async toCreate(source: SourceData): Promise<McpSoftware[]> {
 *     return [{
 *       siteId: source.siteId,
 *       cicSiteId: source.cicSiteId,
 *       category4S: CicSoftwareCategory.E_PERMIT,
 *       epermitProperties: {
 *         epermitId: source.id,
 *         epermitName: source.name,
 *         epermitUrl: source.pdfUrl,
 *         epermitStatus: source.status,
 *         expirationTime: source.expiryDate,
 *         createTime: source.createdAt
 *       }
 *     }];
 *   }
 *
 *   async toUpdate(source: SourceData): Promise<McpSoftwareUpdate[]> {
 *     return [{
 *       id: source.epermitId,
 *       siteId: source.siteId,
 *       cicSiteId: source.cicSiteId,
 *       category4S: CicSoftwareCategory.E_PERMIT,
 *       epermitProperties: {
 *         epermitName: source.name,
 *         epermitStatus: source.status
 *       }
 *     }];
 *   }
 *
 *   async toDelete(source: SourceData): Promise<McpSoftwareDelete[]> {
 *     return [{
 *       id: source.epermitId,
 *       siteId: source.siteId,
 *       category4S: CicSoftwareCategory.E_PERMIT
 *     }];
 *   }
 * }
 * ```
 *
 * Usage with McpService:
 *
 * ```typescript
 * const mapper = new EPermitMapper();
 * await mcpService.pushSoftware(sourceData, mapper, CicSoftwareCategory.E_PERMIT);
 * await mcpService.updateSoftware(sourceData, mapper, CicSoftwareCategory.E_PERMIT);
 * await mcpService.deleteSoftware(sourceData, mapper, CicSoftwareCategory.E_PERMIT);
 * ```
 */
export interface McpSoftwareMapper<TSource> {
  toCreate(source: TSource): Promise<McpSoftware[]>;
  toUpdate?(source: TSource): Promise<McpSoftwareUpdate[]>;
  toDelete?(source: TSource): Promise<McpSoftwareDelete[]>;
}
