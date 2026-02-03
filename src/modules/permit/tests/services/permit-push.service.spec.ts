/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { PermitPushService } from '../../services/permit-push.service';
import { McpService } from '../../../mcp/services/mcp.service';
import { PermitSoftwareMapper } from '../../mappers/permit-software.mapper';
import { PermitAlertMapper } from '../../mappers/permit-alert.mapper';
import { PermitLogTypes } from '../../interface';
import {
  createMockPermitLog,
} from '../helpers/mock-factories';
import {
  createMockMessageQueueService,
  createMockConfigService,
  createMockMcpService,
  createMockAlertMapper,
  createMockSoftwareMapper,
} from '../helpers/mock-services';

describe('PermitPushService', () => {
  let service: PermitPushService;
  let mcpService: ReturnType<typeof createMockMcpService>;
  let alertMapper: ReturnType<typeof createMockAlertMapper>;

  const mockMessageQueueService = createMockMessageQueueService();
  const mockConfigService = createMockConfigService();

  beforeEach(async () => {
    const mockMcpService = createMockMcpService();
    const mockAlertMapper = createMockAlertMapper();
    const mockSoftwareMapper = createMockSoftwareMapper();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PermitPushService,
        {
          provide: McpService,
          useValue: mockMcpService,
        },
        {
          provide: PermitSoftwareMapper,
          useValue: mockSoftwareMapper,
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
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('handleAlertCreate', () => {
    it('should process single PermitLog and call pushAlerts', async () => {
      const mockPermitLog = createMockPermitLog();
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
      const mockPermitLog = createMockPermitLog();
      const logs = [
        mockPermitLog,
        createMockPermitLog({ id: 'log-456' }),
      ];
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
      const mockPermitLog = createMockPermitLog();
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
      const mockPermitLog = createMockPermitLog();
      const errorSpy = jest.spyOn(service['logger'], 'error');
      const testError = new Error('MCP API error');
      (mcpService.pushAlerts as jest.Mock).mockRejectedValueOnce(testError);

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

