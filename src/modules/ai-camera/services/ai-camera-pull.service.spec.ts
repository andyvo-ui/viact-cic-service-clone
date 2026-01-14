import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/sequelize';
import { AiMonitoringPullService } from './ai-camera-pull.service';
import { Monitor } from '../entities/monitor.entity';
import Detection from '../entities/detection.entity';
import { PaginationService } from '../../../common/services/pagination.service';
import { CicAiCameraDto } from '../dto/cic-ai-camera.dto';
import { CicAiCameraAlertVideoDto } from '../dto/cic-ai-camera-alert-video.dto';
import { QueryAiCamerasDto } from '../dto/query-ai-cameras.dto';
import { QueryAiCameraAlertVideosDto } from '../dto/query-ai-camera-alert-videos.dto';
import { QueryWithSiteIdAndTimeAndPaginationDto } from '../../../common/dto/pagination-query.dto';
import { QueryAiCameraMeasurementsDto } from '../dto/query-ai-camera-measurements.dto';
import { QueryAiCameraAlertHandlingStatusDto } from '../dto/query-ai-camera-alert-handling-status.dto';
import { AiCameraAlertMapper } from '../mappers/ai-camera-alert.mapper';
import { CicDeviceCategory } from 'src/modules/mcp/enums/device-category.enum';

type MockRepo = {
  findAll: jest.Mock;
  findAndCountAll: jest.Mock;
  bulkCreate: jest.Mock;
};

describe('AiMonitoringService (pull)', () => {
  let pullService: AiMonitoringPullService;
  let mockMonitorRepository: MockRepo;
  let mockDetectionRepository: MockRepo;
  let mockMapper: jest.Mocked<AiCameraAlertMapper>;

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

    mockMapper = {
      toAlert: jest.fn().mockReturnValue([
        {
          category4S: 'ai-monitoring',
          siteId: 'site-123',
          deviceSn: 'device-sn-123',
          pushAt: new Date().toISOString(),
          alertProperties: {
            alertId: 'alert-123',
            alertType: 'smoking',
            alertLevel: 0,
            alertStatus: 0,
            alertMessage: {
              'en-HK': 'smoking',
              'zh-HK': 'smoking',
              'zh-CN': 'smoking',
            },
            alertTime: new Date().toISOString(),
          },
          additionalProperties: {},
        },
      ]),
      toAlertMedia: jest.fn().mockReturnValue([]),
      toAlertUpdate: jest.fn().mockReturnValue([]),
    } as unknown as jest.Mocked<AiCameraAlertMapper>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiMonitoringPullService,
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
          provide: AiCameraAlertMapper,
          useValue: mockMapper,
        },
      ],
    }).compile();

    pullService = module.get<AiMonitoringPullService>(AiMonitoringPullService);
  });

  describe('pull service queries', () => {
    it('returns device pagination', async () => {
      const query: QueryAiCamerasDto = {
        category4S: CicDeviceCategory.AI_MONITORING,
        siteId: 'site-123',
        cicSiteId: 0,
        machineType: undefined,
        pageSize: 10,
        pageNum: 1,
      };

      mockMonitorRepository.findAndCountAll.mockResolvedValueOnce({
        count: 1,
        rows: [mockMonitor],
      });

      const result = await pullService.getDevices(query);
      expect(result.totalCount).toBe(1);
      expect(result.list[0]).toBeInstanceOf(CicAiCameraDto);
    });

    it('returns alerts pagination', async () => {
      const query: QueryWithSiteIdAndTimeAndPaginationDto = {
        siteId: 'site-123',
        cicSiteId: 0,
        pageSize: 10,
        pageNum: 1,
        startTime: undefined,
        endTime: undefined,
      };

      mockDetectionRepository.findAndCountAll.mockResolvedValueOnce({
        count: 1,
        rows: [mockDetection],
      });

      const result = await pullService.queryAiCameraAlerts(query);
      expect(result.totalCount).toBe(1);
      expect(result.list[0].siteId).toBe('site-123');
      expect(
        (mockMapper.toAlert as unknown as jest.Mock).mock.calls.length,
      ).toBeGreaterThan(0);
    });

    it('returns alert videos pagination', async () => {
      const query: QueryAiCameraAlertVideosDto = {
        siteId: 'site-123',
        cicSiteId: 0,
        alertId: 'alert-123',
        startTime: undefined,
        endTime: undefined,
        pageNum: 1,
        pageSize: 10,
      };

      mockDetectionRepository.findAndCountAll.mockResolvedValueOnce({
        count: 1,
        rows: [mockDetection],
      });

      const result = await pullService.queryAiCameraAlertVideos(query);
      expect(result.totalCount).toBe(1);
      expect(result.list[0]).toBeInstanceOf(CicAiCameraAlertVideoDto);
    });

    it('returns placeholder measurements', async () => {
      const query: QueryAiCameraMeasurementsDto = {
        siteId: 'site-123',
        cicSiteId: 0,
        pageNum: 1,
        pageSize: 10,
      };

      const result = await pullService.queryAiCameraMeasurements(query);
      expect(result.list).toHaveLength(0);
    });

    it('returns placeholder handling status', async () => {
      const query: QueryAiCameraAlertHandlingStatusDto = {
        siteId: 'site-123',
        cicSiteId: 0,
        pageNum: 1,
        pageSize: 10,
      };

      const result = await pullService.queryAiCameraAlertHandlingStatus(query);
      expect(result.list).toHaveLength(0);
    });
  });
});
