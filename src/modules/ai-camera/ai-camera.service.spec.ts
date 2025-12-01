/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/sequelize';
import { AiMonitoringService } from './ai-camera.service';
import { Monitor } from './entities/monitor.entity';
import Detection from './entities/detection.entity';
import { PaginationService } from '../../common/services/pagination.service';
import type { IMessageQueueService } from '../../common/interfaces/message-queue.interface';
import { CmpOAuthService } from '../../common/services/cmp-oauth.service';
import { CicAiCameraDto } from './dto/cic-ai-camera.dto';
import { CicAiCameraMeasurementDto } from './dto/cic-ai-camera-measurement.dto';
import { CicAiCameraAlertDto } from './dto/cic-ai-camera-alert.dto';
import { CicAiCameraAlertVideoDto } from './dto/cic-ai-camera-alert-video.dto';
import { CicAiCameraAlertLicensePlateDto } from './dto/cic-ai-camera-alert-license-plate.dto';
import { CicAiCameraAlertHandlingStatusDto } from './dto/cic-ai-camera-alert-handling-status.dto';
import { QueryAiCamerasDto } from './dto/query-ai-cameras.dto';
import { QueryAiCameraMeasurementsDto } from './dto/query-ai-camera-measurements.dto';
import { QueryWithSiteIdAndTimeAndPaginationDto } from '../../common/dto/pagination-query.dto';
import { QueryAiCameraAlertVideosDto } from './dto/query-ai-camera-alert-videos.dto';
import { QueryAiCameraAlertHandlingStatusDto } from './dto/query-ai-camera-alert-handling-status.dto';

interface MockMonitorRepository {
  findAll: jest.Mock;
  findAndCountAll: jest.Mock;
  bulkCreate: jest.Mock;
}

interface MockDetectionRepository {
  findAll: jest.Mock;
  findAndCountAll: jest.Mock;
  bulkCreate: jest.Mock;
}

describe('AiMonitoringService', () => {
  let service: AiMonitoringService;
  let mockMonitorRepository: MockMonitorRepository;
  let mockDetectionRepository: MockDetectionRepository;
  let mockMessageQueueService: jest.Mocked<IMessageQueueService>;
  let mockCmpOAuthService: jest.Mocked<CmpOAuthService>;

  const mockMonitor = {
    id: 'monitor-123',
    company_code: 'site-123',
    name: 'Camera 1',
    sn: 'device-sn-123',
    connection_uri: 'rtsp://example.com/stream',
    location: 'Location 1',
    description: 'Description 1',
    created_at: new Date('2024-01-01T00:00:00+08:00'),
    updated_at: new Date('2024-01-01T00:00:00+08:00'),
  };

  const mockDetection = {
    id: 'alert-123',
    timestamp: new Date('2024-01-01T00:00:00+08:00'),
    created_at: new Date('2024-01-01T00:00:00+08:00'),
    engine: 'smoking',
    image_url: 'https://example.com/image.jpg',
    video_url: 'https://example.com/video.mp4',
    license_plate: 'ABC123',
    approved: 'yes',
    monitor_id: 'monitor-123',
    monitor: mockMonitor,
  };

  beforeEach(async () => {
    mockMonitorRepository = {
      findAll: jest.fn(),
      findAndCountAll: jest.fn(),
      bulkCreate: jest.fn(),
    };

    mockDetectionRepository = {
      findAll: jest.fn(),
      findAndCountAll: jest.fn(),
      bulkCreate: jest.fn(),
    };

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
        AiMonitoringService,
        PaginationService,
        {
          provide: getModelToken(Monitor),
          useValue: mockMonitorRepository,
        },
        {
          provide: getModelToken(Detection),
          useValue: mockDetectionRepository,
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

    service = module.get<AiMonitoringService>(AiMonitoringService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('onModuleInit', () => {
    it('should subscribe to all required queues', async () => {
      await service.onModuleInit();

      expect(mockMessageQueueService.subscribe).toHaveBeenCalledTimes(4);
      expect(mockMessageQueueService.getQueueName).toHaveBeenCalledWith(
        'cic.ai_camera.devices.push',
      );
      expect(mockMessageQueueService.getQueueName).toHaveBeenCalledWith(
        'cic.ai_camera.alerts.push',
      );
      expect(mockMessageQueueService.getQueueName).toHaveBeenCalledWith(
        'cic.ai_camera.alert_videos.push',
      );
      expect(mockMessageQueueService.getQueueName).toHaveBeenCalledWith(
        'cic.ai_camera.alert_license_plates.push',
      );
    });
  });

  describe('handleAiCameraDevicePushMessage', () => {
    it('should handle device push message and call CMP API', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([mockMonitor])),
        fields: {},
        properties: {},
      };

      // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      await (service as any).handleAiCameraDevicePushMessage(message);

      expect(mockCmpOAuthService.callApi).toHaveBeenCalledWith(
        '/api/v1.0.0/measurementTypes/AI_Monitoring/devices',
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

      // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      await (service as any).handleAiCameraDevicePushMessage(message);

      expect(mockCmpOAuthService.callApi).not.toHaveBeenCalled();
    });

    it('should throw error when message parsing fails', async () => {
      const message = {
        content: Buffer.from('invalid json'),
        fields: {},
        properties: {},
      };

      await expect(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
        (service as any).handleAiCameraDevicePushMessage(message),
      ).rejects.toThrow();
    });

    it('should throw error when CMP API call fails', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([mockMonitor])),
        fields: {},
        properties: {},
      };

      mockCmpOAuthService.callApi.mockRejectedValue(
        new Error('API call failed'),
      );

      await expect(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
        (service as any).handleAiCameraDevicePushMessage(message),
      ).rejects.toThrow('API call failed');
    });
  });

  describe('handleAiCameraAlertPushMessage', () => {
    it('should handle alert push message and call CMP API', async () => {
      const alertData = {
        id: 'alert-123',
        timestamp: new Date('2024-01-01T00:00:00+08:00'),
        created_at: new Date('2024-01-01T00:00:00+08:00'),
        engine: 'smoking',
        image_url: 'https://example.com/image.jpg',
        monitor: mockMonitor,
      };

      const message = {
        content: Buffer.from(JSON.stringify([alertData])),
        fields: {},
        properties: {},
      };

      // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      await (service as any).handleAiCameraAlertPushMessage(message);

      expect(mockCmpOAuthService.callApi).toHaveBeenCalledWith(
        '/api/v1.0.0/measurementTypes/AI_Monitoring/alerts',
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

      // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      await (service as any).handleAiCameraAlertPushMessage(message);

      expect(mockCmpOAuthService.callApi).not.toHaveBeenCalled();
    });

    it('should throw error when message parsing fails', async () => {
      const message = {
        content: Buffer.from('invalid json'),
        fields: {},
        properties: {},
      };

      await expect(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
        (service as any).handleAiCameraAlertPushMessage(message),
      ).rejects.toThrow();
    });

    it('should throw error when CMP API call fails', async () => {
      const alertData = {
        id: 'alert-123',
        timestamp: new Date('2024-01-01T00:00:00+08:00'),
        created_at: new Date('2024-01-01T00:00:00+08:00'),
        engine: 'smoking',
        image_url: 'https://example.com/image.jpg',
        monitor: mockMonitor,
      };

      const message = {
        content: Buffer.from(JSON.stringify([alertData])),
        fields: {},
        properties: {},
      };

      mockCmpOAuthService.callApi.mockRejectedValue(
        new Error('API call failed'),
      );

      await expect(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
        (service as any).handleAiCameraAlertPushMessage(message),
      ).rejects.toThrow('API call failed');
    });
  });

  describe('handleAiCameraAlertVideoPushMessage', () => {
    it('should handle alert video push message and call CMP API', async () => {
      const videoData = {
        id: 'alert-123',
        timestamp: new Date('2024-01-01T00:00:00+08:00'),
        video_url: 'https://example.com/video.mp4',
      };

      const message = {
        content: Buffer.from(JSON.stringify([videoData])),
        fields: {},
        properties: {},
      };

      // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      await (service as any).handleAiCameraAlertVideoPushMessage(message);

      expect(mockCmpOAuthService.callApi).toHaveBeenCalledWith(
        '/api/v1.0.0/measurementTypes/AI_Monitoring/alertMedias',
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

      // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      await (service as any).handleAiCameraAlertVideoPushMessage(message);

      expect(mockCmpOAuthService.callApi).not.toHaveBeenCalled();
    });

    it('should throw error when message parsing fails', async () => {
      const message = {
        content: Buffer.from('invalid json'),
        fields: {},
        properties: {},
      };

      await expect(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
        (service as any).handleAiCameraAlertVideoPushMessage(message),
      ).rejects.toThrow();
    });

    it('should throw error when CMP API call fails', async () => {
      const videoData = {
        id: 'alert-123',
        timestamp: new Date('2024-01-01T00:00:00+08:00'),
        video_url: 'https://example.com/video.mp4',
      };

      const message = {
        content: Buffer.from(JSON.stringify([videoData])),
        fields: {},
        properties: {},
      };

      mockCmpOAuthService.callApi.mockRejectedValue(
        new Error('API call failed'),
      );

      await expect(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
        (service as any).handleAiCameraAlertVideoPushMessage(message),
      ).rejects.toThrow('API call failed');
    });
  });

  describe('handleAiCameraAlertLicensePlatePushMessage', () => {
    it('should handle license plate push message and call CMP API', async () => {
      const licensePlateData = {
        id: 'alert-123',
        timestamp: new Date('2024-01-01T00:00:00+08:00'),
        license_plate: 'ABC123',
      };

      const message = {
        content: Buffer.from(JSON.stringify([licensePlateData])),
        fields: {},
        properties: {},
      };

      // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      await (service as any).handleAiCameraAlertLicensePlatePushMessage(
        message,
      );

      expect(mockCmpOAuthService.callApi).toHaveBeenCalledWith(
        '/api/v1.0.0/measurementTypes/AI_Monitoring/alertLicensePlates',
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

      // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      await (service as any).handleAiCameraAlertLicensePlatePushMessage(
        message,
      );

      expect(mockCmpOAuthService.callApi).not.toHaveBeenCalled();
    });

    it('should throw error when message parsing fails', async () => {
      const message = {
        content: Buffer.from('invalid json'),
        fields: {},
        properties: {},
      };

      await expect(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
        (service as any).handleAiCameraAlertLicensePlatePushMessage(message),
      ).rejects.toThrow();
    });

    it('should throw error when CMP API call fails', async () => {
      const licensePlateData = {
        id: 'alert-123',
        timestamp: new Date('2024-01-01T00:00:00+08:00'),
        license_plate: 'ABC123',
      };

      const message = {
        content: Buffer.from(JSON.stringify([licensePlateData])),
        fields: {},
        properties: {},
      };

      mockCmpOAuthService.callApi.mockRejectedValue(
        new Error('API call failed'),
      );

      await expect(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
        (service as any).handleAiCameraAlertLicensePlatePushMessage(message),
      ).rejects.toThrow('API call failed');
    });
  });

  describe('assertAiCameras', () => {
    it('should return resolved promise', async () => {
      const devices: CicAiCameraDto[] = [
        {
          siteId: 'site-123',
          cicSiteId: 123,
          deviceSn: 'device-sn-123',
          deviceName: 'Camera 1',
          machineType: 152,
          machineId: 'machine-123',
          pushTime: '2024-01-01T00:00:00+08:00',
          metadata: {
            remark: 'Description',
            streamUrl: 'rtsp://example.com',
            locationDesc: 'Location',
            toObject: jest.fn(),
          } as unknown as CicAiCameraDto['metadata'],
          toObject: jest.fn(),
        } as unknown as CicAiCameraDto,
      ];

      mockMonitorRepository.findAll.mockResolvedValue([mockMonitor]);

      const result = await service.assertAiCameras(devices);

      expect(result).toBeUndefined();
      expect(mockMonitorRepository.findAll).toHaveBeenCalled();
    });

    it('should handle errors', async () => {
      const devices: CicAiCameraDto[] = [];
      mockMonitorRepository.findAll.mockRejectedValue(
        new Error('Database error'),
      );

      await expect(service.assertAiCameras(devices)).rejects.toThrow(
        'Database error',
      );
    });
  });

  describe('queryAiCameras', () => {
    it('should return paginated cameras', async () => {
      const query: QueryAiCamerasDto = {
        siteId: 'site-123',
        cicSiteId: 123,
        machineType: 152,
        pageSize: 10,
        pageNum: 1,
      };

      mockMonitorRepository.findAndCountAll.mockResolvedValue({
        count: 1,
        rows: [mockMonitor],
      });

      const result = await service.queryAiCameras(query);

      expect(result.list).toHaveLength(1);
      expect(result.totalCount).toBe(1);
      expect(result.pageSize).toBe(10);
      expect(result.pageNum).toBe(1);
      expect(mockMonitorRepository.findAndCountAll).toHaveBeenCalled();
    });

    it('should filter by siteId', async () => {
      const query: QueryAiCamerasDto = {
        siteId: 'site-123',
        pageSize: 10,
        pageNum: 1,
      };

      mockMonitorRepository.findAndCountAll.mockResolvedValue({
        count: 0,
        rows: [],
      });

      await service.queryAiCameras(query);

      expect(mockMonitorRepository.findAndCountAll).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            company_code: 'site-123',
          }) as unknown as Record<string, unknown>,
        }) as unknown as Record<string, unknown>,
      );
    });

    it('should handle errors', async () => {
      const query: QueryAiCamerasDto = {
        pageSize: 10,
        pageNum: 1,
      };

      mockMonitorRepository.findAndCountAll.mockRejectedValue(
        new Error('Database error'),
      );

      await expect(service.queryAiCameras(query)).rejects.toThrow(
        'Database error',
      );
    });
  });

  describe('insertAiCameraMeasurements', () => {
    it('should return resolved promise', async () => {
      const measurements: CicAiCameraMeasurementDto[] = [];

      const result = await service.insertAiCameraMeasurements(measurements);

      expect(result).toBeUndefined();
    });
  });

  describe('queryAiCameraMeasurements', () => {
    it('should return empty paginated result', async () => {
      const query: QueryAiCameraMeasurementsDto = {
        pageSize: 10,
        pageNum: 1,
      };

      const result = await service.queryAiCameraMeasurements(query);

      expect(result.list).toEqual([]);
      expect(result.totalCount).toBe(0);
      expect(result.pageSize).toBe(10);
      expect(result.pageNum).toBe(1);
    });
  });

  describe('insertAiCameraAlerts', () => {
    it('should return resolved promise', async () => {
      const alerts: CicAiCameraAlertDto[] = [];

      const result = await service.insertAiCameraAlerts(alerts);

      expect(result).toBeUndefined();
    });
  });

  describe('queryAiCameraAlerts', () => {
    it('should return paginated alerts', async () => {
      const query: QueryWithSiteIdAndTimeAndPaginationDto = {
        siteId: 'site-123',
        cicSiteId: 123,
        pageSize: 10,
        pageNum: 1,
      };

      mockDetectionRepository.findAndCountAll.mockResolvedValue({
        count: 1,
        rows: [mockDetection],
      });

      const result = await service.queryAiCameraAlerts(query);

      expect(result.list).toHaveLength(1);
      expect(result.totalCount).toBe(1);
      expect(mockDetectionRepository.findAndCountAll).toHaveBeenCalled();
    });

    it('should filter by startTime and endTime', async () => {
      const query: QueryWithSiteIdAndTimeAndPaginationDto = {
        siteId: 'site-123',
        pageSize: 10,
        pageNum: 1,
        startTime: '2024-01-01T00:00:00+08:00',
        endTime: '2024-01-31T23:59:59+08:00',
      };

      mockDetectionRepository.findAndCountAll.mockResolvedValue({
        count: 0,
        rows: [],
      });

      await service.queryAiCameraAlerts(query);

      expect(mockDetectionRepository.findAndCountAll).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            timestamp: expect.any(Object) as unknown as Record<string, unknown>,
          }) as unknown as Record<string, unknown>,
        }) as unknown as Record<string, unknown>,
      );
    });

    it('should handle errors', async () => {
      const query: QueryWithSiteIdAndTimeAndPaginationDto = {
        siteId: 'site-123',
        pageSize: 10,
        pageNum: 1,
      };

      mockDetectionRepository.findAndCountAll.mockRejectedValue(
        new Error('Database error'),
      );

      await expect(service.queryAiCameraAlerts(query)).rejects.toThrow(
        'Database error',
      );
    });
  });

  describe('insertAiCameraAlertVideos', () => {
    it('should insert alert videos', async () => {
      const videos: CicAiCameraAlertVideoDto[] = [
        {
          alertId: 'alert-123',
          pushTime: '2024-01-01T00:00:00+08:00',
          videoUrl: 'https://example.com/video.mp4',
          toObject: jest.fn(),
        } as unknown as CicAiCameraAlertVideoDto,
      ];

      mockDetectionRepository.bulkCreate.mockResolvedValue([]);

      await service.insertAiCameraAlertVideos(videos);

      expect(mockDetectionRepository.bulkCreate).toHaveBeenCalled();
    });

    it('should handle errors', async () => {
      const videos: CicAiCameraAlertVideoDto[] = [];
      mockDetectionRepository.bulkCreate.mockRejectedValue(
        new Error('Database error'),
      );

      await expect(service.insertAiCameraAlertVideos(videos)).rejects.toThrow(
        'Database error',
      );
    });
  });

  describe('queryAiCameraAlertVideos', () => {
    it('should return empty result when no siteId or cicSiteId', async () => {
      const query: QueryAiCameraAlertVideosDto = {
        pageSize: 10,
        pageNum: 1,
      };

      const result = await service.queryAiCameraAlertVideos(query);

      expect(result.list).toEqual([]);
      expect(result.totalCount).toBe(0);
    });

    it('should return paginated alert videos', async () => {
      const query: QueryAiCameraAlertVideosDto = {
        siteId: 'site-123',
        cicSiteId: 123,
        alertId: 'alert-123',
        pageSize: 10,
        pageNum: 1,
      };

      mockDetectionRepository.findAndCountAll.mockResolvedValue({
        count: 1,
        rows: [mockDetection],
      });

      const result = await service.queryAiCameraAlertVideos(query);

      expect(result.list).toHaveLength(1);
      expect(result.totalCount).toBe(1);
      expect(mockDetectionRepository.findAndCountAll).toHaveBeenCalled();
    });

    it('should filter by alertId', async () => {
      const query: QueryAiCameraAlertVideosDto = {
        siteId: 'site-123',
        alertId: 'alert-123',
        pageSize: 10,
        pageNum: 1,
      };

      mockDetectionRepository.findAndCountAll.mockResolvedValue({
        count: 0,
        rows: [],
      });

      await service.queryAiCameraAlertVideos(query);

      expect(mockDetectionRepository.findAndCountAll).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'alert-123',
          }) as unknown as Record<string, unknown>,
        }) as unknown as Record<string, unknown>,
      );
    });

    it('should filter by startTime and endTime', async () => {
      const query: QueryAiCameraAlertVideosDto = {
        siteId: 'site-123',
        pageSize: 10,
        pageNum: 1,
        startTime: '2024-01-01T00:00:00+08:00',
        endTime: '2024-01-31T23:59:59+08:00',
      };

      mockDetectionRepository.findAndCountAll.mockResolvedValue({
        count: 0,
        rows: [],
      });

      await service.queryAiCameraAlertVideos(query);

      expect(mockDetectionRepository.findAndCountAll).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            timestamp: expect.any(Object) as unknown as Record<string, unknown>,
          }) as unknown as Record<string, unknown>,
        }) as unknown as Record<string, unknown>,
      );
    });

    it('should handle errors', async () => {
      const query: QueryAiCameraAlertVideosDto = {
        siteId: 'site-123',
        pageSize: 10,
        pageNum: 1,
      };

      mockDetectionRepository.findAndCountAll.mockRejectedValue(
        new Error('Database error'),
      );

      await expect(service.queryAiCameraAlertVideos(query)).rejects.toThrow(
        'Database error',
      );
    });
  });

  describe('insertAiCameraAlertLicensePlate', () => {
    it('should return resolved promise', async () => {
      const licensePlates: CicAiCameraAlertLicensePlateDto[] = [];

      const result =
        await service.insertAiCameraAlertLicensePlate(licensePlates);

      expect(result).toBeUndefined();
    });
  });

  describe('insertAiCameraAlertHandlingStatus', () => {
    it('should return resolved promise', async () => {
      const handlingStatuses: CicAiCameraAlertHandlingStatusDto[] = [];

      const result =
        await service.insertAiCameraAlertHandlingStatus(handlingStatuses);

      expect(result).toBeUndefined();
    });
  });

  describe('queryAiCameraAlertHandlingStatus', () => {
    it('should return empty paginated result', async () => {
      const query: QueryAiCameraAlertHandlingStatusDto = {
        pageSize: 10,
        pageNum: 1,
      };

      const result = await service.queryAiCameraAlertHandlingStatus(query);

      expect(result.list).toEqual([]);
      expect(result.totalCount).toBe(0);
      expect(result.pageSize).toBe(10);
      expect(result.pageNum).toBe(1);
    });
  });
});
