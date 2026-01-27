import { McpSoftware } from '../mcp/interfaces/mcp-software.interface';
import { QuerySoftwareDto } from './dto/query-software.dto';

/**
 * Interface for software fetcher services
 * Each software module (digitalized-tracking-system, e-permit, etc.)
 * should implement this interface for Pull API functionality
 */
export interface SoftwareFetchService {
  /**
   * Get paginated list of software
   * Based on Software-004 API
   */
  getSoftwares(query: QuerySoftwareDto): Promise<{
    totalCount: number;
    pageNum: number;
    pageSize: number;
    list: McpSoftware[];
  }>;

  /**
   * Get single software by ID
   * Based on Software-005 API
   */
  getSoftwareById(id: string): Promise<McpSoftware>;
}
