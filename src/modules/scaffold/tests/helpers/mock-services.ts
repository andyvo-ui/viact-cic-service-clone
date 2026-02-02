import { ConfigService } from '@nestjs/config';
import { McpService } from '../../../mcp/services/mcp.service';
import { CmpOAuthService } from '../../../mcp/services/cmp-oauth.service';
import { ScaffoldDeviceMapper } from '../../mappers/scaffold-device.mapper';
import { ScaffoldMeasurementMapper } from '../../mappers/scaffold-measurement.mapper';
import type { IMessageQueueService } from '../../../../common/interfaces/message-queue.interface';

/**
 * Create mock IMessageQueueService
 */
export function createMockMessageQueueService(): jest.Mocked<IMessageQueueService> {
  return {
    subscribe: jest.fn(),
    unsubscribe: jest.fn(),
    publish: jest.fn().mockResolvedValue(undefined),
    getQueueName: jest.fn((key: string) => `test.${key}`),
    getSubscribers: jest.fn().mockReturnValue([]),
  } as unknown as jest.Mocked<IMessageQueueService>;
}

/**
 * Create mock ConfigService for scaffold module
 */
export function createMockConfigService(): jest.Mocked<ConfigService> {
  return {
    get: jest.fn((key: string) => {
      if (key === 'rabbitmq.routingKey.scaffold') {
        return {
          device_created: 'scaffold.devices.created',
          device_updated: 'scaffold.devices.updated',
          device_deleted: 'scaffold.devices.deleted',
          measurement_created: 'scaffold.measurements.created',
        };
      }
      return undefined;
    }),
  } as unknown as jest.Mocked<ConfigService>;
}

/**
 * Create mock McpService
 */
export function createMockMcpService(): jest.Mocked<McpService> {
  return {
    pushDevices: jest.fn().mockResolvedValue(undefined),
    updateDevices: jest.fn().mockResolvedValue(undefined),
    deleteDevices: jest.fn().mockResolvedValue(undefined),
  } as unknown as jest.Mocked<McpService>;
}

/**
 * Create mock CmpOAuthService
 */
export function createMockCmpOAuthService(): jest.Mocked<CmpOAuthService> {
  return {
    callApi: jest.fn().mockResolvedValue({ code: 10000, msg: 'success' }),
  } as unknown as jest.Mocked<CmpOAuthService>;
}

/**
 * Create mock ScaffoldDeviceMapper
 */
export function createMockDeviceMapper(): jest.Mocked<ScaffoldDeviceMapper> {
  return {
    toCreate: jest.fn(),
    toUpdate: jest.fn(),
    toDelete: jest.fn(),
  } as unknown as jest.Mocked<ScaffoldDeviceMapper>;
}

/**
 * Create mock ScaffoldMeasurementMapper
 */
export function createMockMeasurementMapper(): jest.Mocked<ScaffoldMeasurementMapper> {
  return {
    toCmpMeasurements: jest.fn(),
  } as unknown as jest.Mocked<ScaffoldMeasurementMapper>;
}
