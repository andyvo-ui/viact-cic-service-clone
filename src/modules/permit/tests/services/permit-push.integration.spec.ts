import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/sequelize';
import { PermitPushService } from '../../services/permit-push.service';
import { PermitAlertMapper } from '../../mappers/permit-alert.mapper';
import { PermitSoftwareMapper } from '../../mappers/permit-software.mapper';
import { McpService } from '../../../mcp/services/mcp.service';
import { CompanyService } from '../../../company/services/company.service';
import { PermitLogTypes, PermitStatus } from '../../interface';
import { CicSoftwareCategory } from '../../../mcp/enums/software-category.enum';
import { AlertLevel } from '../../../mcp/enums/alert-level.enum';
import { AlertStatus } from '../../../mcp/enums/alert-status.enum';
import { Permit } from '../../entities/permit.entity';
import { PermitLog } from '../../entities/permit_log.entity';

describe('PermitPushService Integration - Alert Flow', () => {
  let service: PermitPushService;
  let mcpService: jest.Mocked<McpService>;
  let companyService: jest.Mocked<CompanyService>;

  const mockPermitLog = {
    id: 'log-integration-123',
    permit_id: 999,
    type: PermitLogTypes.EXPIRED,
    log: {},
    created_by_id: 'user-integration',
    created_by_email: 'integration@test.com',
    created_by_name: 'Integration Test',
    timestamps: 1706400000,
    permit: {
      id: 999,
      pId: 'PERMIT-INT-001',
      company_code: 'SITE-INT',
      valid_start_time: new Date('2024-01-01'),
      valid_end_time: new Date('2024-01-27'),
      status: PermitStatus.EXPIRED,
      name: 'Integration Test Permit',
      address: '999 Integration St',
      created_at: new Date('2024-01-01'),
      updated_at: new Date('2024-01-27'),
    },
  };

  beforeEach(async () => {
    const mockMcpService = {
      pushAlerts: jest.fn().mockResolvedValue(undefined),
    };

    const mockCompanyService = {
      findAndMapCompanyCodeWithCicSiteId: jest.fn().mockResolvedValue({
        'SITE-INT': { siteId: 'SITE-INT', cicSiteId: 888 },
      }),
    };

    const mockMessageQueueService = {
      subscribe: jest.fn(),
      getQueueName: jest.fn((key: string) => `integration.${key}`),
    };

    const mockConfigService = {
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
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PermitPushService,
        PermitAlertMapper,
        {
          provide: McpService,
          useValue: mockMcpService,
        },
        {
          provide: CompanyService,
          useValue: mockCompanyService,
        },
        {
          provide: PermitSoftwareMapper,
          useValue: {},
        },
        {
          provide: getModelToken(Permit),
          useValue: {}, // Mock Permit repository
        },
        {
          provide: getModelToken(PermitLog),
          useValue: {}, // Mock PermitLog repository
        },
        {
          provide: 'IMessageQueueService',
          useValue: mockMessageQueueService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<PermitPushService>(PermitPushService);
    mcpService = module.get(McpService);
    companyService = module.get(CompanyService);
  });

  it('should transform PermitLog to McpAlert and push to MCP API', async () => {
    const message = {
      content: Buffer.from(JSON.stringify([mockPermitLog])),
    };

    await service.handleAlertCreate(message);

    // Verify McpService.pushAlerts was called with correct data structure
    expect(mcpService.pushAlerts).toHaveBeenCalledTimes(1); // eslint-disable-line @typescript-eslint/unbound-method

    // Extract the actual alert passed to pushAlerts
    const callArgs = mcpService.pushAlerts.mock.calls[0];
    const sourceData = callArgs[0];
    const mapper = callArgs[1];

    expect(sourceData).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'log-integration-123' }),
      ]),
    );
    expect(mapper).toBeInstanceOf(PermitAlertMapper);
  });

  it('should create alert with correct structure when mapper is invoked', async () => {
    // Create a real PermitAlertMapper instance
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const mockPermitRepo = {} as any; // Mock Permit repository
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    const mapper = new PermitAlertMapper(companyService, mockPermitRepo);

    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    const alerts = await mapper.toAlert(mockPermitLog as any);

    expect(alerts).toHaveLength(1);

    const alert = alerts[0];

    // Verify required fields
    expect(alert.category4S).toBe(CicSoftwareCategory.E_PERMIT);
    expect(alert.siteId).toBe('SITE-INT');
    expect(alert.cicSiteId).toBe(888);
    expect(alert.deviceSn).toBe('PERMIT-INT-001');
    expect(alert.pushAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    // Verify alert properties
    expect(alert.alertProperties.alertId).toBe('log-integration-123');
    expect(alert.alertProperties.alertType).toBe('expiration'); // EXPIRATION
    expect(alert.alertProperties.alertLevel).toBe(AlertLevel.CRITICAL);
    expect(alert.alertProperties.alertStatus).toBe(AlertStatus.PROCESSED);
    expect(alert.alertProperties.alertTime).toBe('2024-01-28T00:00:00.000Z');

    // Verify multi-language message
    expect(alert.alertProperties.alertMessage).toHaveProperty('en-HK');
    expect(alert.alertProperties.alertMessage).toHaveProperty('zh-HK');
    expect(alert.alertProperties.alertMessage).toHaveProperty('zh-CN');

    // Verify additional properties
    expect(alert.additionalProperties).toHaveProperty('description');
    const description = JSON.parse(
      alert.additionalProperties!.description!,
    ) as { expirationTime: string; permitStatus: string };
    expect(description).toMatchObject({
      expirationTime: '2024-01-27T00:00:00.000Z',
      permitStatus: PermitStatus.EXPIRED,
    });
  });

  it('should handle multiple PermitLogs in single message', async () => {
    const logs = [
      mockPermitLog,
      { ...mockPermitLog, id: 'log-integration-456', permit_id: 1000 },
    ];

    const message = {
      content: Buffer.from(JSON.stringify(logs)),
    };

    await service.handleAlertCreate(message);

    // eslint-disable-next-line @typescript-eslint/unbound-method
    expect(mcpService.pushAlerts).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ id: 'log-integration-123' }),
        expect.objectContaining({ id: 'log-integration-456' }),
      ]),
      expect.any(PermitAlertMapper),
    );
  });
});

