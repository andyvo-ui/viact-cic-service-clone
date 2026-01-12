/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AiMonitoringPushService } from './ai-camera-push.service';
import type { IMessageQueueService } from '../../../common/interfaces/message-queue.interface';
import { McpService } from '../../mcp/mcp.service';
import { AiCameraAlertMapper } from '../mappers/ai-camera-alert.mapper';
import { AiCameraDeviceMapper } from '../mappers/ai-camera-device.mapper';
import { IRabbitMQRoutingKey } from '../../../config/rabbitmq.config';
import Detection from '../entities/detection.entity';
import { Monitor } from '../entities/monitor.entity';

describe('AiMonitoringPushService', () => {
  let pushService: AiMonitoringPushService;
  let mockMessageQueueService: jest.Mocked<IMessageQueueService>;
  let mockMcpService: jest.Mocked<McpService>;
  let mockMapper: jest.Mocked<AiCameraAlertMapper>;
  let mockConfigService: jest.Mocked<ConfigService>;
  let mockDeviceMapper: jest.Mocked<AiCameraDeviceMapper>;

  const routingKeys: IRabbitMQRoutingKey = {
    alert_created: 'ai_camera.alerts.created',
    alert_updated: 'ai_camera.alerts.updated',
    device_created: 'ai_camera.devices.created',
    device_updated: 'ai_camera.devices.updated',
    device_deleted: 'ai_camera.devices.deleted',
    alert_video_push: 'ai_camera.alert_videos.push',
    alert_license_plate_push: 'ai_camera.alert_license_plates.push',
  };

  beforeEach(async () => {
    mockMessageQueueService = {
      publish: jest.fn(),
      subscribe: jest.fn().mockResolvedValue(undefined),
      unsubscribe: jest.fn(),
      getSubscribers: jest.fn().mockReturnValue([]),
      getQueueName: jest.fn((name: string) => name),
    };

    mockMcpService = {
      pushAlerts: jest.fn().mockResolvedValue(undefined),
      pushAlertMedias: jest.fn().mockImplementation(async (source, mapper) => {
        if (mapper.toAlertMedia) {
          await Promise.resolve(mapper.toAlertMedia(source));
        }
      }),
      updateAlerts: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<McpService>;

    mockMapper = {
      toAlert: jest.fn().mockReturnValue([]),
      toAlertMedia: jest.fn().mockReturnValue([]),
      toAlertUpdate: jest.fn().mockReturnValue([]),
    } as unknown as jest.Mocked<AiCameraAlertMapper>;

    mockDeviceMapper = {
      toCreatePayload: jest.fn().mockReturnValue([]),
      toUpdatePayload: jest.fn().mockReturnValue([]),
      toDeletePayload: jest.fn().mockReturnValue([]),
    } as unknown as jest.Mocked<AiCameraDeviceMapper>;

    mockConfigService = {
      get: jest.fn((key: string) => {
        if (key === 'rabbitmq.exchange.name') return 'cic_sp.exchange';
        if (key === 'rabbitmq.routingKey.aiCamera') return routingKeys;
        if (key === 'rabbitmq.queue.maxRetryCount') return 3;
        if (key === 'rabbitmq.queue.draftQueueSuffix') return 'draft';
        return undefined;
      }),
    } as unknown as jest.Mocked<ConfigService>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiMonitoringPushService,
        {
          provide: 'IMessageQueueService',
          useValue: mockMessageQueueService,
        },
        {
          provide: McpService,
          useValue: mockMcpService,
        },
        {
          provide: AiCameraAlertMapper,
          useValue: mockMapper,
        },
        {
          provide: AiCameraDeviceMapper,
          useValue: mockDeviceMapper,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    pushService = module.get<AiMonitoringPushService>(AiMonitoringPushService);
  });

  it('registers subscriptions on module init', async () => {
    await pushService.onModuleInit();

    expect(mockMessageQueueService.subscribe).toHaveBeenCalledTimes(5);
    expect(mockMessageQueueService.subscribe).toHaveBeenCalledWith(
      expect.objectContaining({
        queue: routingKeys.alert_created,
        exchange: 'cic_sp.exchange',
        routingKey: routingKeys.alert_created,
        exchangeType: 'topic',
        enableRetry: true,
      }),
      expect.any(Function),
    );
    expect(mockMessageQueueService.subscribe).toHaveBeenCalledWith(
      expect.objectContaining({
        queue: routingKeys.device_created,
        exchange: 'cic_sp.exchange',
        routingKey: routingKeys.device_created,
        exchangeType: 'topic',
        enableRetry: true,
      }),
      expect.any(Function),
    );
    expect(mockMessageQueueService.subscribe).toHaveBeenCalledWith(
      expect.objectContaining({
        queue: routingKeys.device_updated,
        exchange: 'cic_sp.exchange',
        routingKey: routingKeys.device_updated,
        exchangeType: 'topic',
        enableRetry: true,
      }),
      expect.any(Function),
    );
    expect(mockMessageQueueService.subscribe).toHaveBeenCalledWith(
      expect.objectContaining({
        queue: routingKeys.device_deleted,
        exchange: 'cic_sp.exchange',
        routingKey: routingKeys.device_deleted,
        exchangeType: 'topic',
        enableRetry: true,
      }),
      expect.any(Function),
    );
    expect(mockMessageQueueService.subscribe).toHaveBeenCalledWith(
      expect.objectContaining({
        queue: routingKeys.alert_updated,
        exchange: 'cic_sp.exchange',
        routingKey: routingKeys.alert_updated,
        exchangeType: 'topic',
        enableRetry: true,
      }),
      expect.any(Function),
    );
  });

  it('pushes alerts to CMP', async () => {
    const detection: Detection = {
      id: 'alert-1',
      timestamp: new Date().toISOString() as unknown as Date,
      approved: '',
      monitor_id: 'monitor-1',
      engine: 'smoking',
      image_url: '',
      video_url: '',
      license_plate: '',
      monitor: {
        id: 'monitor-1',
        company_code: 'site-1',
        name: 'cam',
        sn: 'sn-1',
        connection_uri: '',
        location: '',
        description: '',
        created_at: new Date(),
        updated_at: new Date(),
      } as unknown as Detection['monitor'],
      created_at: new Date(),
      updated_at: new Date(),
    } as unknown as Detection;

    mockMapper.toAlert.mockReturnValue([
      {
        category4S: 'ai-monitoring',
        siteId: 'site-1',
        deviceSn: 'sn-1',
        pushAt: new Date().toISOString(),
        alertProperties: {
          alertId: 'alert-1',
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
      },
    ]);

    const message = {
      content: Buffer.from(JSON.stringify([detection])),
    };

    await (pushService as any).handleAiCameraAlertPushMessage(message);

    expect(mockMcpService.pushAlerts).toHaveBeenCalledWith(
      expect.any(Array),
      mockMapper,
    );
  });

  it('pushes alert videos to CMP', async () => {
    const message = {
      content: Buffer.from(
        JSON.stringify([
          {
            id: 'alert-1',
            timestamp: new Date().toISOString(),
            video_url: 'https://video',
            monitor: { company_code: 'site-1', sn: 'sn-1' },
          },
        ]),
      ),
    };

    await (pushService as any).handleAiCameraAlertPushMessage(message);

    expect(mockMapper.toAlertMedia).toHaveBeenCalled();
    expect(mockMcpService.pushAlertMedias).toHaveBeenCalledWith(
      expect.any(Array),
      mockMapper,
    );
  });

  it('pushes device create to CMP', async () => {
    mockDeviceMapper.toCreate.mockReturnValue([
      {
        category4S: 'ai-monitoring',
        pushAt: new Date().toISOString(),
        siteId: 'site-1',
        deviceProperties: { deviceSn: 'sn-1' },
      },
    ]);
    const message = {
      content: Buffer.from(
        JSON.stringify([
          {
            sn: 'sn-1',
            name: 'cam',
            company_code: 'site-1',
          } as Monitor,
        ]),
      ),
    };

    await (pushService as any).handleAiCameraDeviceCreateMessage(message);

    expect(mockDeviceMapper.toCreate).toHaveBeenCalled();
    expect(mockMcpService.pushDevices).toHaveBeenCalledWith(
      expect.any(Array),
      mockDeviceMapper,
    );
  });

  it('pushes device update to CMP', async () => {
    mockDeviceMapper.toUpdate.mockReturnValue([
      {
        category4S: 'ai-monitoring',
        pushAt: new Date().toISOString(),
        siteId: 'site-1',
        deviceProperties: { deviceSn: 'sn-1' },
      },
    ]);
    const message = {
      content: Buffer.from(
        JSON.stringify([
          {
            sn: 'sn-1',
            name: 'cam',
            company_code: 'site-1',
          } as Monitor,
        ]),
      ),
    };

    await (pushService as any).handleAiCameraDeviceUpdateMessage(message);

    expect(mockDeviceMapper.toUpdate).toHaveBeenCalled();
    expect(mockMcpService.updateDevices).toHaveBeenCalledWith(
      expect.any(Array),
      mockDeviceMapper,
    );
  });

  it('pushes device delete to CMP', async () => {
    mockDeviceMapper.toDelete.mockReturnValue([
      { siteId: 'site-1', deviceSn: 'sn-1' },
    ]);
    const message = {
      content: Buffer.from(
        JSON.stringify([
          {
            sn: 'sn-1',
            name: 'cam',
            company_code: 'site-1',
          } as Monitor,
        ]),
      ),
    };

    await (pushService as any).handleAiCameraDeviceDeleteMessage(message);

    expect(mockDeviceMapper.toDelete).toHaveBeenCalled();
    expect(mockMcpService.deleteDevices).toHaveBeenCalledWith(
      expect.any(Array),
      mockDeviceMapper,
    );
  });
});
