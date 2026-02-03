/* eslint-disable @typescript-eslint/unbound-method */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/sequelize';
import { NotFoundException } from '@nestjs/common';
import { PermitService } from '../../permit.service';
import { Permit } from '../../entities/permit.entity';
import { PermitLog } from '../../entities/permit_log.entity';
import { DotAiService } from '../../../../common/services/dot-ai.service';
import type { IMessageQueueService } from '../../../../common/interfaces/message-queue.interface';
import { CmpOAuthService } from '../../../mcp/services/cmp-oauth.service';
import { QueryCicPermitDto } from '../../dto/query-cic-permit.dto';
import { QueryWithSiteIdAndTimeAndPaginationDto } from '../../../../common/dto/pagination-query.dto';
import { QueryCicPermitAlertHandlingStatusDto } from '../../dto/query-cic-permit-alert-handling-status.dto';
import { CicPermitStatus } from '../../cic.interface';
import { PermitStatus, PermitLogTypes } from '../../interface';
import { permitStatusToCicStatus, cicStatusToPermitStatus } from '../../util';

interface MockPermitRepository {
  findOne: jest.Mock;
  findAndCountAll: jest.Mock;
}

interface MockPermitLogRepository {
  findAndCountAll: jest.Mock;
}

describe('PermitService', () => {
  let service: PermitService;
  let mockPermitRepository: MockPermitRepository;
  let mockPermitLogRepository: MockPermitLogRepository;
  let mockDotAiService: jest.Mocked<DotAiService>;
  let mockMessageQueueService: jest.Mocked<IMessageQueueService>;
  let mockCmpOAuthService: jest.Mocked<CmpOAuthService>;

  const mockPermit = {
    id: 1,
    pId: 'P001',
    name: 'Test Permit',
    desc: 'Test Description',
    template_id: 'template-1',
    company_code: 'site-123',
    valid_start_time: new Date('2024-01-01T00:00:00+08:00'),
    valid_end_time: new Date('2024-12-31T23:59:59+08:00'),
    language: 'en',
    enabled_sequential_approval: false,
    status: PermitStatus.OPEN,
    address: 'Test Address',
    is_draft: false,
    zones: [],
    form_config: {},
    form_data: {},
    pdf_bounding_box_mapping: null,
    created_at: new Date('2024-01-01T00:00:00+08:00'),
    updated_at: new Date('2024-01-01T00:00:00+08:00'),
    created_by: 'user-1',
    file_url: '',
    workflow_setting: {},
  };

  const mockPermitLog = {
    id: 'log-123',
    permit_id: 1,
    log: null,
    type: PermitLogTypes.CREATE_PERMIT,
    created_by_id: 'user-1',
    created_by_email: 'user@example.com',
    created_by_name: 'Test User',
    timestamps: new Date('2024-01-01T00:00:00+08:00').getTime(),
    permit: mockPermit,
  };

  beforeEach(async () => {
    mockPermitRepository = {
      findOne: jest.fn(),
      findAndCountAll: jest.fn(),
    };

    mockPermitLogRepository = {
      findAndCountAll: jest.fn(),
    };

    mockDotAiService = {
      get: jest.fn(),
      post: jest.fn(),
      put: jest.fn(),
      patch: jest.fn(),
      delete: jest.fn(),
      callApi: jest.fn(),
    } as unknown as jest.Mocked<DotAiService>;

    mockMessageQueueService = {
      publish: jest.fn().mockResolvedValue(undefined),
      subscribe: jest.fn().mockResolvedValue(undefined),
      unsubscribe: jest.fn().mockResolvedValue(undefined),
      getSubscribers: jest.fn().mockReturnValue([]),
      getQueueName: jest.fn((name: string) => name),
    };

    mockCmpOAuthService = {
      callApi: jest.fn().mockResolvedValue({ data: {} }),
      getAccessToken: jest.fn().mockResolvedValue('token'),
      getCachedToken: jest.fn().mockReturnValue(null),
      clearTokenCache: jest.fn(),
      fetchNewToken: jest.fn().mockResolvedValue('token'),
      refreshAccessToken: jest.fn().mockResolvedValue('token'),
      cacheToken: jest.fn(),
      isTokenValid: jest.fn().mockReturnValue(true),
      shouldRefreshToken: jest.fn().mockReturnValue(false),
    } as unknown as jest.Mocked<CmpOAuthService>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PermitService,
        {
          provide: getModelToken(Permit),
          useValue: mockPermitRepository,
        },
        {
          provide: getModelToken(PermitLog),
          useValue: mockPermitLogRepository,
        },
        {
          provide: DotAiService,
          useValue: mockDotAiService,
        },
        {
          provide: 'IMessageQueueService',
          useValue: mockMessageQueueService,
        },
        {
          provide: CmpOAuthService,
          useValue: mockCmpOAuthService,
        },
      ],
    }).compile();

    service = module.get<PermitService>(PermitService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('onModuleInit', () => {
    it('should subscribe to permit, permit delete, and alert queues', async () => {
      await service.onModuleInit();

      expect(mockMessageQueueService.getQueueName).toHaveBeenCalledWith(
        'cic.permit.permits.push',
      );
      expect(mockMessageQueueService.getQueueName).toHaveBeenCalledWith(
        'cic.permit.permits.delete',
      );
      expect(mockMessageQueueService.getQueueName).toHaveBeenCalledWith(
        'cic.permit.alerts.push',
      );
      expect(mockMessageQueueService.subscribe).toHaveBeenCalledTimes(3);
    });
  });

  describe('getPermitPdf', () => {
    it('should return PDF buffer when permit exists', async () => {
      const mockPdfBuffer = new ArrayBuffer(100);
      mockPermitRepository.findOne.mockResolvedValue(mockPermit);
      mockDotAiService.get.mockResolvedValue(mockPdfBuffer);

      const result = await service.getPermitPdf('P001');

      expect(mockPermitRepository.findOne).toHaveBeenCalledWith({
        where: { pId: 'P001' },
      });
      expect(mockDotAiService.get).toHaveBeenCalledWith(
        'api/permit/external/1/pdf',
        { responseType: 'arraybuffer' },
      );
      expect(result).toBeInstanceOf(Buffer);
      expect(Buffer.isBuffer(result)).toBe(true);
    });

    it('should throw NotFoundException when permit does not exist', async () => {
      mockPermitRepository.findOne.mockResolvedValue(null);

      await expect(service.getPermitPdf('P999')).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.getPermitPdf('P999')).rejects.toThrow(
        'Permit not found',
      );
    });

    it('should throw error when DotAiService fails', async () => {
      mockPermitRepository.findOne.mockResolvedValue(mockPermit);
      mockDotAiService.get.mockRejectedValue(new Error('API error'));

      await expect(service.getPermitPdf('P001')).rejects.toThrow('API error');
    });
  });

  describe('queryPermits', () => {
    it('should query permits with pagination', async () => {
      const query: QueryCicPermitDto = {
        siteId: 'site-123',
        cicSiteId: 123,
        pageNum: 1,
        pageSize: 10,
      };

      mockPermitRepository.findAndCountAll.mockResolvedValue({
        count: 1,
        rows: [mockPermit],
      });

      const result = await service.queryPermits(query);

      expect(mockPermitRepository.findAndCountAll).toHaveBeenCalledWith({
        where: { company_code: 'site-123' },
        limit: 10,
        offset: 0,
        order: [['created_at', 'DESC']],
      });
      expect(result).toEqual({
        list: expect.any(Array),
        totalCount: 1,
        pageSize: 10,
        pageNum: 1,
      });
      expect(result.list).toHaveLength(1);
    });

    it('should query permits with status filter', async () => {
      const query: QueryCicPermitDto = {
        siteId: 'site-123',
        cicSiteId: 123,
        pageNum: 1,
        pageSize: 10,
        status: CicPermitStatus.EFFECTIVE,
      };

      mockPermitRepository.findAndCountAll.mockResolvedValue({
        count: 1,
        rows: [{ ...mockPermit, status: PermitStatus.CLOSED }],
      });

      const result = await service.queryPermits(query);

      expect(mockPermitRepository.findAndCountAll).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: PermitStatus.CLOSED,
          }),
        }),
      );
      expect(result.totalCount).toBe(1);
    });

    it('should query permits with time range filter', async () => {
      const query: QueryCicPermitDto = {
        siteId: 'site-123',
        cicSiteId: 123,
        pageNum: 1,
        pageSize: 10,
        startTime: '2024-01-01T00:00:00+08:00',
        endTime: '2024-12-31T23:59:59+08:00',
      };

      mockPermitRepository.findAndCountAll.mockResolvedValue({
        count: 1,
        rows: [mockPermit],
      });

      await service.queryPermits(query);

      expect(mockPermitRepository.findAndCountAll).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            created_at: expect.any(Object),
          }),
        }),
      );
    });

    it('should handle empty results', async () => {
      const query: QueryCicPermitDto = {
        siteId: 'site-123',
        cicSiteId: 123,
        pageNum: 1,
        pageSize: 10,
      };

      mockPermitRepository.findAndCountAll.mockResolvedValue({
        count: 0,
        rows: [],
      });

      const result = await service.queryPermits(query);

      expect(result.totalCount).toBe(0);
      expect(result.list).toHaveLength(0);
    });

    it('should handle errors', async () => {
      const query: QueryCicPermitDto = {
        siteId: 'site-123',
        cicSiteId: 123,
        pageNum: 1,
        pageSize: 10,
      };

      mockPermitRepository.findAndCountAll.mockRejectedValue(
        new Error('Database error'),
      );

      await expect(service.queryPermits(query)).rejects.toThrow(
        'Database error',
      );
    });
  });

  describe('queryAlerts', () => {
    it('should query alerts with pagination', async () => {
      const query: QueryWithSiteIdAndTimeAndPaginationDto = {
        siteId: 'site-123',
        cicSiteId: 123,
        pageNum: 1,
        pageSize: 10,
      };

      mockPermitLogRepository.findAndCountAll.mockResolvedValue({
        count: 1,
        rows: [mockPermitLog],
      });

      const result = await service.queryAlerts(query);

      expect(mockPermitLogRepository.findAndCountAll).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {},
          include: expect.arrayContaining([
            expect.objectContaining({
              as: 'permit',
              where: { company_code: 'site-123' },
            }),
          ]),
          limit: 10,
          offset: 0,
          order: [['timestamps', 'DESC']],
        }),
      );
      expect(result).toEqual({
        list: expect.any(Array),
        totalCount: 1,
        pageSize: 10,
        pageNum: 1,
      });
    });

    it('should query alerts with time range filter', async () => {
      const query: QueryWithSiteIdAndTimeAndPaginationDto = {
        siteId: 'site-123',
        cicSiteId: 123,
        pageNum: 1,
        pageSize: 10,
        startTime: '2024-01-01T00:00:00+08:00',
        endTime: '2024-12-31T23:59:59+08:00',
      };

      mockPermitLogRepository.findAndCountAll.mockResolvedValue({
        count: 1,
        rows: [mockPermitLog],
      });

      await service.queryAlerts(query);

      expect(mockPermitLogRepository.findAndCountAll).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            timestamps: expect.any(Object),
          }),
        }),
      );
    });

    it('should handle empty results', async () => {
      const query: QueryWithSiteIdAndTimeAndPaginationDto = {
        siteId: 'site-123',
        cicSiteId: 123,
        pageNum: 1,
        pageSize: 10,
      };

      mockPermitLogRepository.findAndCountAll.mockResolvedValue({
        count: 0,
        rows: [],
      });

      const result = await service.queryAlerts(query);

      expect(result.totalCount).toBe(0);
      expect(result.list).toHaveLength(0);
    });

    it('should handle errors', async () => {
      const query: QueryWithSiteIdAndTimeAndPaginationDto = {
        siteId: 'site-123',
        cicSiteId: 123,
        pageNum: 1,
        pageSize: 10,
      };

      mockPermitLogRepository.findAndCountAll.mockRejectedValue(
        new Error('Database error'),
      );

      await expect(service.queryAlerts(query)).rejects.toThrow(
        'Database error',
      );
    });
  });

  describe('queryPermitAlertHandlingStatuses', () => {
    it('should return empty list', async () => {
      const query: QueryCicPermitAlertHandlingStatusDto = {
        pageNum: 1,
        pageSize: 10,
        alertId: 'alert-123',
      };

      const result = await service.queryPermitAlertHandlingStatuses(query);

      expect(result).toEqual({
        list: [],
        totalCount: 0,
        pageSize: 10,
        pageNum: 1,
      });
    });
  });

  describe('Status mapping', () => {
    it('should map all PermitStatus to CicPermitStatus correctly', () => {
      // Test all PermitStatus values are mapped
      expect(permitStatusToCicStatus[PermitStatus.OPEN]).toBe(
        CicPermitStatus.APPLIED_FOR,
      );
      expect(permitStatusToCicStatus[PermitStatus.WORK_STARTED]).toBe(
        CicPermitStatus.UNDER_APPROVAL,
      );
      expect(permitStatusToCicStatus[PermitStatus.CLOSED]).toBe(
        CicPermitStatus.EFFECTIVE,
      );
      expect(permitStatusToCicStatus[PermitStatus.REJECTED]).toBe(
        CicPermitStatus.CANCELLED,
      );
      expect(permitStatusToCicStatus[PermitStatus.REVOKED]).toBe(
        CicPermitStatus.CANCELLED,
      );
      expect(permitStatusToCicStatus[PermitStatus.EXPIRED]).toBe(
        CicPermitStatus.EXPIRED_NOT_CANCELLED,
      );
      expect(permitStatusToCicStatus[PermitStatus.DELETED]).toBe(
        CicPermitStatus.CANCELLED,
      );
      expect(permitStatusToCicStatus[PermitStatus.CANCELLED]).toBe(
        CicPermitStatus.CANCELLED,
      );
      expect(permitStatusToCicStatus[PermitStatus.EXTENSION]).toBe(
        CicPermitStatus.EFFECTIVE,
      );
    });

    it('should map all CicPermitStatus to PermitStatus correctly', () => {
      expect(cicStatusToPermitStatus[CicPermitStatus.APPLIED_FOR]).toBe(
        PermitStatus.OPEN,
      );
      expect(cicStatusToPermitStatus[CicPermitStatus.UNDER_APPROVAL]).toBe(
        PermitStatus.WORK_STARTED,
      );
      expect(cicStatusToPermitStatus[CicPermitStatus.EFFECTIVE]).toBe(
        PermitStatus.CLOSED,
      );
      expect(cicStatusToPermitStatus[CicPermitStatus.CANCELLED]).toBe(
        PermitStatus.CANCELLED,
      );
      expect(
        cicStatusToPermitStatus[CicPermitStatus.EXPIRED_NOT_CANCELLED],
      ).toBe(PermitStatus.EXPIRED);
    });
  });

  describe('handlePermitPushMessage', () => {
    it('should handle permit push message and call CMP API', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([mockPermit])),
        fields: {},
        properties: {},
      };

      // Access private method via bracket notation
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call
      await (service as any).handlePermitPushMessage(message);

      expect(mockCmpOAuthService.callApi).toHaveBeenCalledWith(
        'api/v1.0.0/measurementTypes/E_Permit/addEpermit',
        'POST',
        expect.any(Array),
      );
    });

    it('should return early when content is empty', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
        fields: {},
        properties: {},
      };

      // eslint-disable-next-line @typescript-eslint/no-unsafe-call
      await (service as any).handlePermitPushMessage(message);

      expect(mockCmpOAuthService.callApi).not.toHaveBeenCalled();
    });

    it('should throw error when message parsing fails', async () => {
      const message = {
        content: Buffer.from('invalid json'),
        fields: {},
        properties: {},
      };

      await expect(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call
        (service as any).handlePermitPushMessage(message),
      ).rejects.toThrow();
    });

    it('should throw error when CMP API call fails', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([mockPermit])),
        fields: {},
        properties: {},
      };

      mockCmpOAuthService.callApi.mockRejectedValue(
        new Error('API call failed'),
      );

      await expect(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call
        (service as any).handlePermitPushMessage(message),
      ).rejects.toThrow('API call failed');
    });
  });

  describe('handlePermitDeletingMessage', () => {
    it('should handle permit deleting message and call CMP API', async () => {
      const message = {
        content: Buffer.from(JSON.stringify(mockPermit)),
        fields: {},
        properties: {},
      };

      // eslint-disable-next-line @typescript-eslint/no-unsafe-call
      await (service as any).handlePermitDeletingMessage(message);

      expect(mockCmpOAuthService.callApi).toHaveBeenCalledWith(
        `api/v1.0.0/measurementTypes/E_Permit/deleteEpermit/${mockPermit.pId}`,
        'DELETE',
      );
    });

    it('should throw error when message parsing fails', async () => {
      const message = {
        content: Buffer.from('invalid json'),
        fields: {},
        properties: {},
      };

      await expect(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call
        (service as any).handlePermitDeletingMessage(message),
      ).rejects.toThrow();
    });

    it('should throw error when CMP API call fails', async () => {
      const message = {
        content: Buffer.from(JSON.stringify(mockPermit)),
        fields: {},
        properties: {},
      };

      mockCmpOAuthService.callApi.mockRejectedValue(
        new Error('API call failed'),
      );

      await expect(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call
        (service as any).handlePermitDeletingMessage(message),
      ).rejects.toThrow('API call failed');
    });
  });

  describe('handlePermitAlertPushMessage', () => {
    it('should handle permit alert push message and call CMP API', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([mockPermitLog])),
        fields: {},
        properties: {},
      };

      // eslint-disable-next-line @typescript-eslint/no-unsafe-call
      await (service as any).handlePermitAlertPushMessage(message);

      expect(mockCmpOAuthService.callApi).toHaveBeenCalledWith(
        'api/v1.0.0/measurementTypes/E_Permit/alerts',
        'POST',
        expect.any(Array),
      );
    });

    it('should return early when content is empty', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
        fields: {},
        properties: {},
      };

      // eslint-disable-next-line @typescript-eslint/no-unsafe-call
      await (service as any).handlePermitAlertPushMessage(message);

      expect(mockCmpOAuthService.callApi).not.toHaveBeenCalled();
    });

    it('should throw error when message parsing fails', async () => {
      const message = {
        content: Buffer.from('invalid json'),
        fields: {},
        properties: {},
      };

      await expect(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call
        (service as any).handlePermitAlertPushMessage(message),
      ).rejects.toThrow();
    });

    it('should throw error when CMP API call fails', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([mockPermitLog])),
        fields: {},
        properties: {},
      };

      mockCmpOAuthService.callApi.mockRejectedValue(
        new Error('API call failed'),
      );

      await expect(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call
        (service as any).handlePermitAlertPushMessage(message),
      ).rejects.toThrow('API call failed');
    });
  });
});

