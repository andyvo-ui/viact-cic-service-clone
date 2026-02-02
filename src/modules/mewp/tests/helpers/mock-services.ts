import { ConfigService } from '@nestjs/config';
import { McpService } from '../../../mcp/services/mcp.service';
import { MewpAlertMapper } from '../../mappers/mewp-alert.mapper';
import { MewpDeviceMapper } from '../../mappers/mewp-device.mapper';
import type { IMessageQueueService } from '../../../../common/interfaces/message-queue.interface';
import { getModelToken } from '@nestjs/sequelize';
import MewpDevice from '../../entities/mewp-device.entity';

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
 * Create mock ConfigService for mewp module
 */
export function createMockConfigService(): jest.Mocked<ConfigService> {
  return {
    get: jest.fn((key: string) => {
      if (key === 'rabbitmq.routingKey.mewp') {
        return {
          alert_created: 'mewp.alerts.created',
          alert_updated: 'mewp.alerts.updated',
          device_created: 'mewp.devices.created',
          device_updated: 'mewp.devices.updated',
          device_deleted: 'mewp.devices.deleted',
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
    pushAlerts: jest.fn().mockResolvedValue(undefined),
    updateAlerts: jest.fn().mockResolvedValue(undefined),
    pushDevices: jest.fn().mockResolvedValue(undefined),
    updateDevices: jest.fn().mockResolvedValue(undefined),
    deleteDevices: jest.fn().mockResolvedValue(undefined),
  } as unknown as jest.Mocked<McpService>;
}

/**
 * Create mock MewpAlertMapper
 */
export function createMockAlertMapper(): jest.Mocked<MewpAlertMapper> {
  return {
    toAlert: jest.fn(),
    toAlertUpdate: jest.fn(),
  } as unknown as jest.Mocked<MewpAlertMapper>;
}

/**
 * Create mock MewpDeviceMapper
 */
export function createMockDeviceMapper(): jest.Mocked<MewpDeviceMapper> {
  return {
    toCreate: jest.fn(),
    toUpdate: jest.fn(),
    toDelete: jest.fn(),
  } as unknown as jest.Mocked<MewpDeviceMapper>;
}

/**
 * Create mock MewpDevice repository
 */
export function createMockMewpDeviceRepository(): jest.Mocked<
  typeof MewpDevice
> {
  return {
    findAll: jest.fn(),
    findOne: jest.fn(),
  } as unknown as jest.Mocked<typeof MewpDevice>;
}
