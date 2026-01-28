import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { PermitPushService } from './permit-push.service';
import { McpService } from '../../mcp/services/mcp.service';
import { PermitSoftwareMapper } from '../mappers/permit-software.mapper';
import { PermitAlertMapper } from '../mappers/permit-alert.mapper';
import { PermitLogTypes, PermitStatus } from '../interface';

describe('PermitPushService - handleAlertCreate', () => {
  let service: PermitPushService;
  let mcpService: jest.Mocked<McpService>;
  let alertMapper: jest.Mocked<PermitAlertMapper>;
  let messageQueueService: any;

  const mockPermitLog = {
    id: 'log-123',
    permit_id: 456,
    type: PermitLogTypes.EXPIRED,
    log: {},
    created_by_id: 'user-1',
    created_by_email: 'test@example.com',
    created_by_name: 'Test User',
    timestamps: 1706400000,
    permit: {
      id: 456,
      pId: 'PERMIT-001',
      company_code: 'SITE-123',
      valid_start_time: new Date('2024-01-01'),
      valid_end_time: new Date('2024-01-27'),
      status: PermitStatus.EXPIRED,
      name: 'Test Permit',
      address: '123 Test St',
      created_at: new Date('2024-01-01'),
      updated_at: new Date('2024-01-27'),
    },
  };

  beforeEach(async () => {
    const mockMcpService = {
      pushAlerts: jest.fn().mockResolvedValue(undefined),
    };

    const mockAlertMapper = {
      toAlert: jest.fn(),
    };

    const mockMessageQueueService = {
      subscribe: jest.fn(),
      getQueueName: jest.fn((key: string) => `test.${key}`),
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
        {
          provide: McpService,
          useValue: mockMcpService,
        },
        {
          provide: PermitSoftwareMapper,
          useValue: {},
        },
        {
          provide: PermitAlertMapper,
          useValue: mockAlertMapper,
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
    alertMapper = module.get(PermitAlertMapper);
    messageQueueService = module.get('IMessageQueueService');
  });

  describe('handleAlertCreate', () => {
    it('should process single PermitLog and call pushAlerts', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([mockPermitLog])),
      };

      await service.handleAlertCreate(message);

      expect(mcpService.pushAlerts).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            id: 'log-123',
            permit_id: 456,
            type: PermitLogTypes.EXPIRED,
          }),
        ]),
        alertMapper,
      );
      expect(mcpService.pushAlerts).toHaveBeenCalledTimes(1);
    });

    it('should process multiple PermitLogs', async () => {
      const logs = [mockPermitLog, { ...mockPermitLog, id: 'log-456' }];
      const message = {
        content: Buffer.from(JSON.stringify(logs)),
      };

      await service.handleAlertCreate(message);

      expect(mcpService.pushAlerts).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ id: 'log-123' }),
          expect.objectContaining({ id: 'log-456' }),
        ]),
        alertMapper,
      );
    });

    it('should return early if content array is empty', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
      };

      await service.handleAlertCreate(message);

      expect(mcpService.pushAlerts).not.toHaveBeenCalled();
    });

    it('should log success with permit IDs', async () => {
      const logSpy = jest.spyOn(service['logger'], 'log');
      const message = {
        content: Buffer.from(JSON.stringify([mockPermitLog])),
      };

      await service.handleAlertCreate(message);

      expect(logSpy).toHaveBeenCalledWith(
        expect.stringContaining('handleAlertCreate successfully'),
      );
      expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('log-123'));
    });

    it('should throw error and log on parsing failure', async () => {
      const errorSpy = jest.spyOn(service['logger'], 'error');
      const message = {
        content: Buffer.from('invalid json'),
      };

      await expect(service.handleAlertCreate(message)).rejects.toThrow();

      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('Error handleAlertCreate'),
      );
      expect(mcpService.pushAlerts).not.toHaveBeenCalled();
    });

    it('should throw error and log on pushAlerts failure', async () => {
      const errorSpy = jest.spyOn(service['logger'], 'error');
      const testError = new Error('MCP API error');
      mcpService.pushAlerts.mockRejectedValueOnce(testError);

      const message = {
        content: Buffer.from(JSON.stringify([mockPermitLog])),
      };

      await expect(service.handleAlertCreate(message)).rejects.toThrow(
        'MCP API error',
      );

      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('Error handleAlertCreate: MCP API error'),
      );
    });
  });
});
