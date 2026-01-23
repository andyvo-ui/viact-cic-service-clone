import { Injectable, Logger } from '@nestjs/common';
import { ClickHouseService } from '../../clickhouse/clickhouse.service';
import { McpLogEntry } from '../interfaces/mcp-log.interface';

@Injectable()
export class McpLogService {
  private readonly logger = new Logger(McpLogService.name);
  private readonly tableName = 'cp_to_cmp_event_logs';

  constructor(private readonly clickHouseService: ClickHouseService) {}

  async log(entry: McpLogEntry): Promise<void> {
    const ts = new Date(entry.timestamp);
    const timestamp = this.formatTimestamp(ts);

    const row: McpLogEntry = {
      ...entry,
      timestamp,
      siteId: entry.siteId || '',
      deviceSn: entry.deviceSn || '',
      category4S: entry.category4S,
      cicSiteId:
        entry.cicSiteId === undefined || entry.cicSiteId === null
          ? undefined
          : Number(entry.cicSiteId),
      payload:
        entry.payload === undefined || entry.payload === null
          ? ''
          : JSON.stringify(entry.payload),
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

  /**
   * ClickHouse DateTime64(3) friendly UTC format: YYYY-MM-DD HH:mm:ss.SSS
   */
  private formatTimestamp(date: Date): string {
    const pad = (n: number, width = 2) => n.toString().padStart(width, '0');
    const year = date.getUTCFullYear();
    const month = pad(date.getUTCMonth() + 1);
    const day = pad(date.getUTCDate());
    const hours = pad(date.getUTCHours());
    const minutes = pad(date.getUTCMinutes());
    const seconds = pad(date.getUTCSeconds());
    const millis = pad(date.getUTCMilliseconds(), 3);
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}.${millis}`;
  }
}
