import { Injectable, Logger } from '@nestjs/common';
import { ClickHouseService } from '../../clickhouse/clickhouse.service';
import { McpLogEntry } from '../interfaces/mcp-log.interface';

@Injectable()
export class McpLogService {
  private readonly logger = new Logger(McpLogService.name);
  private readonly tableName = 'cp_to_cmp_event_logs';

  constructor(private readonly clickHouseService: ClickHouseService) {}

  async log(entry: McpLogEntry): Promise<void> {
    const row: McpLogEntry = {
      timestamp: entry.timestamp || new Date().toISOString(),
      action: entry.action,
      resource: entry.resource,
      category4S: entry.category4S,
      siteId: entry.siteId,
      cicSiteId: entry.cicSiteId,
      status: entry.status,
      errorMessage: entry.errorMessage,
      payload: entry.payload,
    };

    try {
      await this.clickHouseService.insert(this.tableName, [row as never]);
    } catch (error) {
      this.logger.warn(
        `Failed to write MCP log to ClickHouse: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
    }
  }
}
