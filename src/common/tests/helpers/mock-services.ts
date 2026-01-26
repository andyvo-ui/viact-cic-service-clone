import type { IMessageQueueService } from '../../interfaces/message-queue.interface';
import { CmpOAuthService } from '../../../modules/mcp/services/cmp-oauth.service';

/**
 * Create mock IMessageQueueService
 * Shared across all modules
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
 * Create mock CmpOAuthService
 * Shared across all modules
 */
export function createMockCmpOAuthService(): jest.Mocked<CmpOAuthService> {
  return {
    callApi: jest.fn().mockResolvedValue({}),
    getAccessToken: jest.fn().mockResolvedValue('mock-token'),
    getCachedToken: jest.fn().mockReturnValue(null),
    clearTokenCache: jest.fn(),
  } as unknown as jest.Mocked<CmpOAuthService>;
}
