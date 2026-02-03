import { ConfigService } from '@nestjs/config';
import { McpService } from '../../../mcp/services/mcp.service';
import { SmartGateAlertMapper } from '../../mappers/smart-gate-alert.mapper';
import { SmartGateDeviceMapper } from '../../mappers/smart-gate-device.mapper';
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
 * Create mock ConfigService for smart gate module
 */
export function createMockConfigService(): jest.Mocked<ConfigService> {
  return {
    get: jest.fn((key: string) => {
      if (key === 'rabbitmq.routingKey.smartGate') {
        return {
          alert_created: 'smart_gate.alerts.created',
          alert_updated: 'smart_gate.alerts.updated',
          device_created: 'smart_gate.devices.created',
          device_updated: 'smart_gate.devices.updated',
          device_deleted: 'smart_gate.devices.deleted',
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
 * Create mock SmartGateAlertMapper
 */
export function createMockAlertMapper(): jest.Mocked<SmartGateAlertMapper> {
  return {
    toAlert: jest.fn(),
    toAlertUpdate: jest.fn(),
  } as unknown as jest.Mocked<SmartGateAlertMapper>;
}

/**
 * Create mock SmartGateDeviceMapper
 */
export function createMockDeviceMapper(): jest.Mocked<SmartGateDeviceMapper> {
  return {
    toCreate: jest.fn(),
    toUpdate: jest.fn(),
    toDelete: jest.fn(),
  } as unknown as jest.Mocked<SmartGateDeviceMapper>;
}
