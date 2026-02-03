import { ConfigService } from '@nestjs/config';
import { McpService } from '../../../mcp/services/mcp.service';
import { PermitAlertMapper } from '../../mappers/permit-alert.mapper';
import { PermitSoftwareMapper } from '../../mappers/permit-software.mapper';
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
 * Create mock ConfigService for permit module
 */
export function createMockConfigService(): jest.Mocked<ConfigService> {
  return {
    get: jest.fn((key: string) => {
      if (key === 'rabbitmq.routingKey.permit') {
        return {
          alert_created: 'permit.alerts.created',
          alert_updated: 'permit.alerts.updated',
          software_created: 'permit.softwares.created',
          software_updated: 'permit.softwares.updated',
          software_deleted: 'permit.softwares.deleted',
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
 * Create mock PermitAlertMapper
 */
export function createMockAlertMapper(): jest.Mocked<PermitAlertMapper> {
  return {
    toAlert: jest.fn(),
    toAlertUpdate: jest.fn(),
  } as unknown as jest.Mocked<PermitAlertMapper>;
}

/**
 * Create mock PermitSoftwareMapper
 */
export function createMockSoftwareMapper(): jest.Mocked<PermitSoftwareMapper> {
  return {
    toCreate: jest.fn(),
    toUpdate: jest.fn(),
    toDelete: jest.fn(),
  } as unknown as jest.Mocked<PermitSoftwareMapper>;
}
