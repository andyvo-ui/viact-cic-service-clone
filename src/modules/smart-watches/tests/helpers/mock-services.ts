import type { IMessageQueueService } from '../../../../common/interfaces/message-queue.interface';
import { ClickHouseService } from '../../../clickhouse/clickhouse.service';
import { CmpOAuthService } from '../../../../common/services/cmp-oauth.service';
import { ClickHouseDateTimeService } from '../../../../common/services/clickhouse-datetime.service';

/**
 * Create mock IMessageQueueService
 */
export function createMockMessageQueueService(): jest.Mocked<IMessageQueueService> {
  return {
    publish: jest.fn().mockResolvedValue(undefined),
    subscribe: jest.fn().mockResolvedValue(undefined),
    unsubscribe: jest.fn().mockResolvedValue(undefined),
    getSubscribers: jest.fn().mockReturnValue([]),
    getQueueName: jest.fn((name: string) => name),
  };
}

/**
 * Create mock ClickHouseService
 */
export function createMockClickHouseService(): jest.Mocked<ClickHouseService> {
  return {
    query: jest.fn().mockResolvedValue([]),
    insert: jest.fn().mockResolvedValue(undefined),
    close: jest.fn().mockResolvedValue(undefined),
  } as unknown as jest.Mocked<ClickHouseService>;
}

/**
 * Create mock CmpOAuthService
 */
export function createMockCmpOAuthService(): jest.Mocked<CmpOAuthService> {
  return {
    callApi: jest.fn().mockResolvedValue({}),
    getAccessToken: jest.fn().mockResolvedValue('mock-token'),
    getCachedToken: jest.fn().mockReturnValue(null),
    clearTokenCache: jest.fn(),
  } as unknown as jest.Mocked<CmpOAuthService>;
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
