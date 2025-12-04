import { ClickHouseService } from '../../../clickhouse/clickhouse.service';
import { ClickHouseDateTimeService } from '../../../../common/services/clickhouse-datetime.service';
// Import shared mock services from common
import {
  createMockMessageQueueService,
  createMockCmpOAuthService,
} from '../../../../common/tests/helpers/mock-services';

// Re-export shared mocks for backward compatibility
export { createMockMessageQueueService, createMockCmpOAuthService };

/**
 * Create mock ClickHouseService
 * Gas sensors specific - uses ClickHouse for events and alerts
 */
export function createMockClickHouseService(): jest.Mocked<ClickHouseService> {
  return {
    query: jest.fn().mockResolvedValue([]),
    insert: jest.fn().mockResolvedValue(undefined),
    close: jest.fn().mockResolvedValue(undefined),
  } as unknown as jest.Mocked<ClickHouseService>;
}

/**
 * Create mock ClickHouseDateTimeService
 */
export function createMockClickHouseDateTimeService(): jest.Mocked<ClickHouseDateTimeService> {
  return {
    convertToClickHouseDateTime: jest
      .fn()
      .mockImplementation((dateTime: string) => {
        // Simple mock: remove timezone and replace T with space
        return dateTime.replace(/[+-]\d{2}:\d{2}$/, '').replace('T', ' ');
      }),
    convertMultipleToClickHouseDateTime: jest
      .fn()
      .mockImplementation((dateTimes: string[]) =>
        dateTimes.map((dt) =>
          dt.replace(/[+-]\d{2}:\d{2}$/, '').replace('T', ' '),
        ),
      ),
  } as unknown as jest.Mocked<ClickHouseDateTimeService>;
}
