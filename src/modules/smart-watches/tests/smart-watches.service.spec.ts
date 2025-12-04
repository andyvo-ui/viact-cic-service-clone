/* eslint-disable @typescript-eslint/unbound-method */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/sequelize';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SmartWatchesService } from '../services/smart-watches.service';
import { SmartWatch } from '../entities/smart_watch.entity';
import { PaginationService } from '../../../common/services/pagination.service';
import { ClickHouseService } from '../../clickhouse/clickhouse.service';
import { ClickHouseDateTimeService } from '../../../common/services/clickhouse-datetime.service';
import { CmpOAuthService } from '../../../common/services/cmp-oauth.service';
import {
  createMockSmartWatch,
  createMockSmartWatchEvent,
  createMockSmartWatchAlertEvent,
} from './helpers/mock-factories';
import {
  createMockClickHouseService,
  createMockClickHouseDateTimeService,
} from './helpers/mock-services';
import {
  createMockMessageQueueService,
  createMockCmpOAuthService,
} from '../../../common/tests/helpers/mock-services';
import {
  createMockSmartWatchRepository,
  setupMockSmartWatchRepository,
} from './helpers/mock-repositories';

describe('SmartWatchesService', () => {
  let service: SmartWatchesService;
  let mockSmartWatchRepository: ReturnType<
    typeof createMockSmartWatchRepository
  >;
  let mockMessageQueueService: ReturnType<typeof createMockMessageQueueService>;
  let mockClickHouseService: ReturnType<typeof createMockClickHouseService>;
  let mockCmpOAuthService: ReturnType<typeof createMockCmpOAuthService>;
  let mockClickHouseDateTimeService: ReturnType<
    typeof createMockClickHouseDateTimeService
  >;
  let mockPaginationService: jest.Mocked<PaginationService>;

  beforeEach(async () => {
    mockSmartWatchRepository = createMockSmartWatchRepository();
    setupMockSmartWatchRepository(mockSmartWatchRepository);
    mockMessageQueueService = createMockMessageQueueService();
    mockClickHouseService = createMockClickHouseService();
    mockCmpOAuthService = createMockCmpOAuthService();
    mockClickHouseDateTimeService = createMockClickHouseDateTimeService();

    mockPaginationService = {
      paginate: jest.fn().mockResolvedValue({
        list: [createMockSmartWatch()],
        totalCount: 1,
        pageSize: 10,
        pageNum: 1,
      }),
    } as unknown as jest.Mocked<PaginationService>;

    const mockConfigService = {
      get: jest.fn((key: string, defaultValue?: string) => {
        if (key === 'clickhouse.database') {
          return 'iot_raw_data';
        }
        return defaultValue;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SmartWatchesService,
        {
          provide: getModelToken(SmartWatch),
          useValue: mockSmartWatchRepository,
        },
        {
          provide: PaginationService,
          useValue: mockPaginationService,
        },
        {
          provide: ClickHouseService,
          useValue: mockClickHouseService,
        },
        {
          provide: ClickHouseDateTimeService,
          useValue: mockClickHouseDateTimeService,
        },
        {
          provide: 'IMessageQueueService',
          useValue: mockMessageQueueService,
        },
        {
          provide: CmpOAuthService,
          useValue: mockCmpOAuthService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<SmartWatchesService>(SmartWatchesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('onModuleInit', () => {
    it('should subscribe to measurement and alert queues on module initialization', async () => {
      mockMessageQueueService.getQueueName.mockImplementation((name: string) =>
        name.includes('measurement')
          ? 'cic.smart_watch.measurement.push'
          : 'cic.smart_watch.alert.push',
      );
      mockMessageQueueService.getSubscribers.mockReturnValue([
        'cic.smart_watch.measurement.push',
        'cic.smart_watch.alert.push',
      ]);

      await service.onModuleInit();

      expect(mockMessageQueueService.subscribe).toHaveBeenCalledTimes(2);
      expect(mockMessageQueueService.getSubscribers).toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should return all smart watches', async () => {
      const mockWatches = [
        createMockSmartWatch({ id: 'watch-1' }),
        createMockSmartWatch({ id: 'watch-2' }),
      ];
      mockSmartWatchRepository.findAll.mockResolvedValue(mockWatches);

      const result = await service.findAll();

      expect(result).toEqual(mockWatches);
      expect(mockSmartWatchRepository.findAll).toHaveBeenCalled();
    });

    it('should return empty array when no watches found', async () => {
      mockSmartWatchRepository.findAll.mockResolvedValue([]);

      const result = await service.findAll();

      expect(result).toEqual([]);
    });
  });

  describe('findOne', () => {
    it('should return a smart watch by id', async () => {
      const mockWatch = createMockSmartWatch({ id: 'test-id' });
      mockSmartWatchRepository.findByPk.mockResolvedValue(mockWatch);

      const result = await service.findOne('test-id');

      expect(result).toEqual(mockWatch);
      expect(mockSmartWatchRepository.findByPk).toHaveBeenCalledWith('test-id');
    });

    it('should throw NotFoundException when watch not found', async () => {
      mockSmartWatchRepository.findByPk.mockResolvedValue(null);

      await expect(service.findOne('non-existent')).rejects.toThrow(
        NotFoundException,
      );
      expect(mockSmartWatchRepository.findByPk).toHaveBeenCalledWith(
        'non-existent',
      );
    });
  });

  describe('findAllPaginated', () => {
    it('should return paginated smart watches with siteId', async () => {
      const options = {
        pageNum: 1,
        pageSize: 10,
        siteId: 'test-site-id',
      };

      const result = await service.findAllPaginated(options);

      expect(result).toBeDefined();
      expect(mockPaginationService.paginate).toHaveBeenCalled();
    });

    it('should return paginated smart watches with cicSiteId', async () => {
      const options = {
        pageNum: 1,
        pageSize: 10,
        cicSiteId: 123456,
      };

      const result = await service.findAllPaginated(options);

      expect(result).toBeDefined();
      expect(mockPaginationService.paginate).toHaveBeenCalled();
    });

    it('should throw BadRequestException when neither siteId nor cicSiteId provided', async () => {
      const options = {
        pageNum: 1,
        pageSize: 10,
      };

      await expect(service.findAllPaginated(options)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should filter by deviceSn when provided', async () => {
      const options = {
        pageNum: 1,
        pageSize: 10,
        siteId: 'test-site-id',
        deviceSn: 'device-sn-123',
      };

      await service.findAllPaginated(options);

      expect(mockPaginationService.paginate).toHaveBeenCalled();
      const callArgs = mockPaginationService.paginate.mock.calls[0];
      expect(callArgs[1].additionalWhere).toHaveProperty('id', 'device-sn-123');
    });
  });

  describe('findAllMeasurements', () => {
    it('should return paginated measurements with siteId', async () => {
      const mockClickHouseResult = [
        {
          timestamp: '2025-01-01 09:00:00',
          sn: 'SN-8655078237',
          company_code: 'test-site-id',
          heart_rate: 72,
          temperature: 36.5,
        },
      ];

      mockClickHouseService.query
        .mockResolvedValueOnce([{ total: 1 }]) // count query
        .mockResolvedValueOnce(mockClickHouseResult); // data query

      const options = {
        pageNum: 1,
        pageSize: 10,
        siteId: 'test-site-id',
      };

      const result = await service.findAllMeasurements(options);

      expect(result).toBeDefined();
      expect(mockClickHouseService.query).toHaveBeenCalled();
    });

    it('should throw BadRequestException when neither siteId nor cicSiteId provided', async () => {
      const options = {
        pageNum: 1,
        pageSize: 10,
      };

      await expect(service.findAllMeasurements(options)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should filter by startTime and endTime when provided', async () => {
      mockClickHouseService.query
        .mockResolvedValueOnce([{ total: 1 }])
        .mockResolvedValueOnce([]);

      const options = {
        pageNum: 1,
        pageSize: 10,
        siteId: 'test-site-id',
        startTime: '2025-01-01T09:00:00+08:00',
        endTime: '2025-01-02T09:00:00+08:00',
      };

      await service.findAllMeasurements(options);

      expect(
        mockClickHouseDateTimeService.convertToClickHouseDateTime,
      ).toHaveBeenCalledTimes(2);
    });
  });

  describe('findAllAlerts', () => {
    it('should return paginated alerts with siteId', async () => {
      const mockClickHouseResult = [
        {
          alert_id: 'alert-123',
          event_id: 'event-456',
          trigger_time: '2025-01-01 09:00:00',
          sn: 'SN-8655078237',
          company_code: 'test-site-id',
          event_types: "['standstill']",
        },
      ];

      mockClickHouseService.query
        .mockResolvedValueOnce([{ total: 1 }]) // count query
        .mockResolvedValueOnce(mockClickHouseResult); // data query

      const options = {
        pageNum: 1,
        pageSize: 10,
        siteId: 'test-site-id',
      };

      const result = await service.findAllAlerts(options);

      expect(result).toBeDefined();
      expect(mockClickHouseService.query).toHaveBeenCalled();
    });

    it('should throw BadRequestException when neither siteId nor cicSiteId provided', async () => {
      const options = {
        pageNum: 1,
        pageSize: 10,
      };

      await expect(service.findAllAlerts(options)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should filter by alertType when provided', async () => {
      mockClickHouseService.query
        .mockResolvedValueOnce([{ total: 1 }])
        .mockResolvedValueOnce([]);

      const options = {
        pageNum: 1,
        pageSize: 10,
        siteId: 'test-site-id',
        alertType: 2,
      };

      await service.findAllAlerts(options);

      expect(mockClickHouseService.query).toHaveBeenCalled();
    });
  });

  describe('handleMeasurementPushMessage', () => {
    it('should process measurement message and call CMP API', async () => {
      const mockEvent = createMockSmartWatchEvent();
      const message = {
        content: Buffer.from(JSON.stringify(mockEvent)),
        fields: {},
        properties: {},
      };

      // Access private method via type casting and bind context
      type MessageType = {
        content: Buffer;
        fields: Record<string, unknown>;
        properties: Record<string, unknown>;
      };
      const handleMessage = (
        service as unknown as {
          handleMeasurementPushMessage: (message: MessageType) => Promise<void>;
        }
      ).handleMeasurementPushMessage.bind(service);

      await handleMessage(message);

      expect(mockCmpOAuthService.callApi).toHaveBeenCalledWith(
        '/api/v1.0.0/measurementTypes/Smart_Monitoring_Device/measurements',
        'POST',
        expect.any(Array),
      );
    });

    it('should throw error when event is invalid', async () => {
      const invalidEvent = { sn: null, company_code: null };
      const message = {
        content: Buffer.from(JSON.stringify(invalidEvent)),
        fields: {},
        properties: {},
      };

      type MessageType = {
        content: Buffer;
        fields: Record<string, unknown>;
        properties: Record<string, unknown>;
      };
      const handleMessage = (
        service as unknown as {
          handleMeasurementPushMessage: (message: MessageType) => Promise<void>;
        }
      ).handleMeasurementPushMessage.bind(service);

      await expect(handleMessage(message)).rejects.toThrow(BadRequestException);
    });
  });

  describe('handleAlertPushMessage', () => {
    it('should process alert message and call CMP API', async () => {
      const mockAlertEvent = createMockSmartWatchAlertEvent({
        event_id: 'event-id-456',
      });
      const mockDeviceEvent = createMockSmartWatchEvent({
        id: 'event-id-456',
        sn: 'SN-8655078237',
        company_code: 'test-site-id',
      });

      // Mock ClickHouse query to return device event with alert_id matching
      mockClickHouseService.query.mockResolvedValueOnce([
        {
          ...mockDeviceEvent,
          alert_id: mockAlertEvent.id,
          event_id: mockAlertEvent.event_id,
        },
      ]);

      const message = {
        content: Buffer.from(JSON.stringify(mockAlertEvent)),
        fields: {},
        properties: {},
      };

      type MessageType = {
        content: Buffer;
        fields: Record<string, unknown>;
        properties: Record<string, unknown>;
      };
      const handleMessage = (
        service as unknown as {
          handleAlertPushMessage: (message: MessageType) => Promise<void>;
        }
      ).handleAlertPushMessage.bind(service);

      await handleMessage(message);

      expect(mockClickHouseService.query).toHaveBeenCalled();
      expect(mockCmpOAuthService.callApi).toHaveBeenCalledWith(
        '/api/v1.0.0/measurementTypes/Smart_Monitoring_Device/alerts',
        'POST',
        expect.any(Array),
      );
    });

    it('should throw error when alert event is invalid', async () => {
      const invalidAlert = { id: null, event_id: null };
      const message = {
        content: Buffer.from(JSON.stringify(invalidAlert)),
        fields: {},
        properties: {},
      };

      type MessageType = {
        content: Buffer;
        fields: Record<string, unknown>;
        properties: Record<string, unknown>;
      };
      const handleMessage = (
        service as unknown as {
          handleAlertPushMessage: (message: MessageType) => Promise<void>;
        }
      ).handleAlertPushMessage.bind(service);

      await expect(handleMessage(message)).rejects.toThrow(BadRequestException);
    });
  });
});
