import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { SmartGatePushService } from '../../../src/modules/smart-gate/services/smart-gate-push.service';
import { SmartGateAlertMapper } from '../../../src/modules/smart-gate/mappers/smart-gate-alert.mapper';
import { SmartGateDeviceMapper } from '../../../src/modules/smart-gate/mappers/smart-gate-device.mapper';
import { McpService } from '../../../src/modules/mcp/services/mcp.service';
import { CmpOAuthService } from '../../../src/modules/mcp/services/cmp-oauth.service';
import { CompanyService } from '../../../src/modules/company/services/company.service';
import { McpLogService } from '../../../src/modules/mcp/services/mcp-log.service';

export interface SmartGatePushTestContext {
  module: TestingModule;
  service: SmartGatePushService;
  cmpCallApiMock: jest.Mock;
  mockCompanyService: { findAndMapCompanyCodeWithCicSiteId: jest.Mock };
}

/**
 * Create a focused Nest TestingModule for Smart Gate push handlers.
 *
 * This factory:
 * - Instantiates the real SmartGatePushService, mappers, McpService, and McpLogService
 * - Provides a stub IMessageQueueService (no real RabbitMQ connection)
 * - Provides a CmpOAuthService whose callApi can be injected from the e2e spec.
 *   When no implementation is provided, it defaults to a simple 200/10000 stub.
 * - Provides a stub CompanyService whose mapping behavior can be overridden in tests
 *
 * E2E specs that need to hit a real CMP API should pass a jest.fn() implementation
 * that delegates to callCmpApi(...) with a real access token.
 */
export async function createSmartGatePushTestModule(
  providedCallApiMock?: jest.Mock,
): Promise<SmartGatePushTestContext> {
  const cmpCallApiMock: jest.Mock =
    providedCallApiMock ??
    jest.fn().mockResolvedValue({
      status: 200,
      data: {
        code: 10000,
        msg: 'success',
      },
    });

  const mockMessageQueueService = {
    subscribe: jest.fn(),
    publish: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn((key: string) => {
      if (key === 'rabbitmq.routingKey.smartGate') {
        return {
          alert_created: 'smart_gate.alerts.created',
          alert_updated: 'smart_gate.alerts.updated',
          device_created: 'smart_gate.devices.created',
          device_updated: 'smart_gate.devices.updated',
          device_deleted: 'smart_gate.devices.deleted',
          measurement_created: undefined,
        };
      }

      if (key === 'rabbitmq.exchange.name') {
        return 'cic_sp.exchange';
      }

      if (key === 'rabbitmq.prefix') {
        return 'dev';
      }

      if (key === 'rabbitmq.queue.maxRetryCount') {
        return 3;
      }

      if (key === 'rabbitmq.queue.draftQueueSuffix') {
        return 'draft';
      }

      return undefined;
    }),
  };

  const mockCompanyService = {
    findAndMapCompanyCodeWithCicSiteId: jest.fn().mockResolvedValue({
      XPC: { siteId: 'XPC', cicSiteId: 1001 },
    }),
  };

  const mockMcpLogService = {
    log: jest.fn().mockResolvedValue(undefined),
  };

  const module: TestingModule = await Test.createTestingModule({
    providers: [
      SmartGatePushService,
      SmartGateAlertMapper,
      SmartGateDeviceMapper,
      McpService,
      {
        provide: 'IMessageQueueService',
        useValue: mockMessageQueueService,
      },
      {
        provide: ConfigService,
        useValue: mockConfigService,
      },
      {
        provide: CmpOAuthService,
        useValue: { callApi: cmpCallApiMock },
      },
      {
        provide: CompanyService,
        useValue: mockCompanyService,
      },
      {
        provide: McpLogService,
        useValue: mockMcpLogService,
      },
    ],
  }).compile();

  const service = module.get<SmartGatePushService>(SmartGatePushService);

  return {
    module,
    service,
    cmpCallApiMock,
    mockCompanyService,
  };
}
