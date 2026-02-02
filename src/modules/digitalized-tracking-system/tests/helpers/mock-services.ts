import { ConfigService } from '@nestjs/config';
import { McpService } from '../../../mcp/services/mcp.service';
import { PlantToolAlertMapper } from '../../mappers/plant-tool-alert.mapper';
import { PlantToolSoftwareMapper } from '../../mappers/plant-tool-software.mapper';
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
 * Create mock ConfigService for digitalized tracking system
 */
export function createMockConfigService(): jest.Mocked<ConfigService> {
  return {
    get: jest.fn((key: string) => {
      if (key === 'rabbitmq.routingKey.digitalizedTrackingSystem') {
        return {
          alert_created: 'digitalized_tracking_system.alerts.created',
          alert_updated: 'digitalized_tracking_system.alerts.updated',
          software_created: 'digitalized_tracking_system.softwares.created',
          software_updated: 'digitalized_tracking_system.softwares.updated',
          software_deleted: 'digitalized_tracking_system.softwares.deleted',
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
    pushSoftware: jest.fn().mockResolvedValue(undefined),
    updateSoftware: jest.fn().mockResolvedValue(undefined),
    deleteSoftware: jest.fn().mockResolvedValue(undefined),
  } as unknown as jest.Mocked<McpService>;
}

/**
 * Create mock PlantToolAlertMapper
 */
export function createMockAlertMapper(): jest.Mocked<PlantToolAlertMapper> {
  return {
    toAlert: jest.fn(),
    toAlertUpdate: jest.fn(),
  } as unknown as jest.Mocked<PlantToolAlertMapper>;
}

/**
 * Create mock PlantToolSoftwareMapper
 */
export function createMockSoftwareMapper(): jest.Mocked<PlantToolSoftwareMapper> {
  return {
    toCreate: jest.fn(),
    toUpdate: jest.fn(),
    toDelete: jest.fn(),
  } as unknown as jest.Mocked<PlantToolSoftwareMapper>;
}
