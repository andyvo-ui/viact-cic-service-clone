import { Injectable, Logger } from '@nestjs/common';

/**
 * ClickHouse DateTime Utility Service
 * Provides methods to convert datetime strings to ClickHouse DateTime format
 */
@Injectable()
export class ClickHouseDateTimeService {
  private readonly logger = new Logger(ClickHouseDateTimeService.name);

  /**
   * Convert datetime string to ClickHouse DateTime format (YYYY-MM-DD HH:MM:SS)
   * Handles timezone offsets by converting to UTC
   *
   * @param dateTimeString - Datetime string in ISO 8601 format (e.g., '2025-01-01T09:00:00+08:00')
   * @returns Formatted datetime string in ClickHouse format (e.g., '2025-01-01 01:00:00')
   *
   * @example
   * convertToClickHouseDateTime('2025-01-01T09:00:00+08:00')
   * // Returns: '2025-01-01 01:00:00' (converted to UTC)
   */
  convertToClickHouseDateTime(dateTimeString: string): string {
    try {
      // Normalize URL-encoded timezone offset: space (from +) -> +
      // Pattern: YYYY-MM-DDTHH:mm:ss HH:mm -> YYYY-MM-DDTHH:mm:ss+HH:mm
      const normalized = dateTimeString.replace(
        /(\d{2}:\d{2}:\d{2})\s(\d{2}:\d{2})$/,
        '$1+$2',
      );

      const date = new Date(normalized);

      // Check if date is valid
      if (Number.isNaN(date.getTime())) {
        throw new Error(`Invalid date string: ${dateTimeString}`);
      }

      // Format as YYYY-MM-DD HH:MM:SS (ClickHouse DateTime format)
      const year = date.getUTCFullYear();
      const month = String(date.getUTCMonth() + 1).padStart(2, '0');
      const day = String(date.getUTCDate()).padStart(2, '0');
      const hours = String(date.getUTCHours()).padStart(2, '0');
      const minutes = String(date.getUTCMinutes()).padStart(2, '0');
      const seconds = String(date.getUTCSeconds()).padStart(2, '0');
      return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
    } catch (error) {
      this.logger.warn(
        `Failed to parse datetime: ${dateTimeString}, using as-is`,
        error,
      );
      // If parsing fails, try to remove timezone and return
      return dateTimeString.replace(/[+-]\d{2}:\d{2}$/, '').replace('T', ' ');
    }
  }

  /**
   * Convert multiple datetime strings to ClickHouse DateTime format
   *
   * @param dateTimeStrings - Array of datetime strings
   * @returns Array of formatted datetime strings
   */
  convertMultipleToClickHouseDateTime(dateTimeStrings: string[]): string[] {
    return dateTimeStrings.map((dt) => this.convertToClickHouseDateTime(dt));
  }
}
