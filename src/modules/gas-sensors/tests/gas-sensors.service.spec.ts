/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/sequelize';
import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GasSensorsService } from '../services/gas-sensors.service';
import { GasSensor } from '../entities/gas-sensor.entity';
import { PaginationService } from '../../../common/services/pagination.service';
import { ClickHouseService } from '../../clickhouse/clickhouse.service';
import { ClickHouseDateTimeService } from '../../../common/services/clickhouse-datetime.service';
import { CmpOAuthService } from '../../mcp/services/cmp-oauth.service';
import {
  createMockGasSensor,
  createMockGasMeterEvent,
  createMockGasMeterAlertEvent,
  createMockGasDeviceWithMapping,
} from './helpers/mock-factories';
import {
  createMockMessageQueueService,
  createMockCmpOAuthService,
} from '../../../common/tests/helpers/mock-services';
import {
  createMockClickHouseService,
  createMockClickHouseDateTimeService,
} from './helpers/mock-services';
import {
  createMockGasSensorRepository,
  setupMockGasSensorRepository,
} from './helpers/mock-repositories';

describe('GasSensorsService', () => {
  let service: GasSensorsService;
  let mockGasSensorRepository: ReturnType<typeof createMockGasSensorRepository>;
  let mockMessageQueueService: ReturnType<typeof createMockMessageQueueService>;
  let mockClickHouseService: ReturnType<typeof createMockClickHouseService>;
  let mockCmpOAuthService: ReturnType<typeof createMockCmpOAuthService>;
  let mockClickHouseDateTimeService: ReturnType<
    typeof createMockClickHouseDateTimeService
  >;
  let mockPaginationService: jest.Mocked<PaginationService>;

  beforeEach(async () => {
    mockGasSensorRepository = createMockGasSensorRepository();
    setupMockGasSensorRepository(mockGasSensorRepository);
    mockMessageQueueService = createMockMessageQueueService();
    mockClickHouseService = createMockClickHouseService();
    mockCmpOAuthService = createMockCmpOAuthService();
    mockClickHouseDateTimeService = createMockClickHouseDateTimeService();

    mockPaginationService = {
      paginate: jest.fn().mockResolvedValue({
        list: [createMockGasSensor()],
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
        GasSensorsService,
        {
          provide: getModelToken(GasSensor),
          useValue: mockGasSensorRepository,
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

    service = module.get<GasSensorsService>(GasSensorsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('onModuleInit', () => {
    it('should subscribe to device, measurement, and alert queues on module initialization', async () => {
      mockMessageQueueService.getQueueName.mockImplementation(
        (name: string) => {
          if (name.includes('device')) {
            return 'cic.gas_sensor.device.push';
          }
          if (name.includes('measurement')) {
            return 'cic.gas_sensor.measurement.push';
          }
          return 'cic.gas_sensor.alert.push';
        },
      );
      mockMessageQueueService.getSubscribers.mockReturnValue([
        'cic.gas_sensor.device.push',
        'cic.gas_sensor.measurement.push',
        'cic.gas_sensor.alert.push',
      ]);

      await service.onModuleInit();

      expect(mockMessageQueueService.subscribe).toHaveBeenCalledTimes(3);
      expect(mockMessageQueueService.getSubscribers).toHaveBeenCalled();
    });
  });

  describe('findAllPaginated', () => {
    it('should return paginated gas sensor devices with siteId', async () => {
      const mockDevice = createMockGasSensor();
      mockGasSensorRepository.findAndCountAll.mockResolvedValue({
        rows: [mockDevice],
        count: 1,
      });

      const options = {
        pageNum: 1,
        pageSize: 10,
        siteId: 'demo_demo_3eb55b6e-01af-4b73-8c9c-70dc9b854a2a',
      };

      const result = await service.findAllPaginated(options);

      expect(result).toBeDefined();
      expect(result.list).toHaveLength(1);
      expect(result.totalCount).toBe(1);
      expect(mockGasSensorRepository.findAndCountAll).toHaveBeenCalled();
    });

    it('should return paginated gas sensor devices with cicSiteId', async () => {
      const mockDevice = createMockGasSensor();
      mockGasSensorRepository.findAndCountAll.mockResolvedValue({
        rows: [mockDevice],
        count: 1,
      });

      const options = {
        pageNum: 1,
        pageSize: 10,
        cicSiteId: 54458493849,
      };

      const result = await service.findAllPaginated(options);

      expect(result).toBeDefined();
      expect(result.list).toHaveLength(1);
      expect(result.totalCount).toBe(1);
      expect(mockGasSensorRepository.findAndCountAll).toHaveBeenCalled();
    });

    it('should throw BadRequestException when neither siteId nor cicSiteId is provided', async () => {
      const options = {
        pageNum: 1,
        pageSize: 10,
      };

      await expect(service.findAllPaginated(options)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('findAllMeasurements', () => {
    it('should return measurements with siteId', async () => {
      const mockEvent = createMockGasMeterEvent();
      mockClickHouseService.query
        .mockResolvedValueOnce([{ total: 1 }])
        .mockResolvedValueOnce([mockEvent]);

      const options = {
        pageNum: 1,
        pageSize: 10,
        siteId: 'demo_demo_3eb55b6e-01af-4b73-8c9c-70dc9b854a2a',
        startTime: '2025-11-20T00:00:00Z',
        endTime: '2025-11-20T23:59:59Z',
      };

      const result = await service.findAllMeasurements(options);

      expect(result).toBeDefined();
      expect(result.list).toBeDefined();
      expect(result.totalCount).toBe(1);
      expect(mockClickHouseService.query).toHaveBeenCalledTimes(2);
    });

    it('should throw BadRequestException when neither siteId nor cicSiteId is provided', async () => {
      const options = {
        pageNum: 1,
        pageSize: 10,
        startTime: '2025-11-20T00:00:00Z',
        endTime: '2025-11-20T23:59:59Z',
      };

      await expect(service.findAllMeasurements(options)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should filter by deviceSn when provided', async () => {
      const mockEvent = createMockGasMeterEvent();
      mockClickHouseService.query
        .mockResolvedValueOnce([{ total: 1 }])
        .mockResolvedValueOnce([mockEvent]);

      const options = {
        pageNum: 1,
        pageSize: 10,
        siteId: 'demo_demo_3eb55b6e-01af-4b73-8c9c-70dc9b854a2a',
        deviceSn: '0813163497',
        startTime: '2025-11-20T00:00:00Z',
        endTime: '2025-11-20T23:59:59Z',
      };

      await service.findAllMeasurements(options);

      expect(mockClickHouseService.query).toHaveBeenCalled();
      const queryCall = mockClickHouseService.query.mock.calls[1];
      expect(queryCall[0]).toContain('sn = {deviceSn:String}');
    });
  });

  describe('findAllAlerts', () => {
    it('should return alerts with siteId', async () => {
      const mockAlert = createMockGasMeterAlertEvent();
      const mockEvent = createMockGasMeterEvent();

      mockClickHouseService.query
        .mockResolvedValueOnce([{ total: 1 }])
        .mockResolvedValueOnce([
          {
            ...mockAlert,
            ...mockEvent,
          },
        ]);

      const options = {
        pageNum: 1,
        pageSize: 10,
        siteId: 'demo_demo_3eb55b6e-01af-4b73-8c9c-70dc9b854a2a',
        startTime: '2025-11-20T00:00:00Z',
        endTime: '2025-11-20T23:59:59Z',
      };

      const result = await service.findAllAlerts(options);

      expect(result).toBeDefined();
      expect(result.list).toBeDefined();
      expect(result.totalCount).toBe(1);
      expect(mockClickHouseService.query).toHaveBeenCalledTimes(2);
    });

    it('should throw BadRequestException when neither siteId nor cicSiteId is provided', async () => {
      const options = {
        pageNum: 1,
        pageSize: 10,
        startTime: '2025-11-20T00:00:00Z',
        endTime: '2025-11-20T23:59:59Z',
      };

      await expect(service.findAllAlerts(options)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should filter by alertType when provided', async () => {
      const mockAlert = createMockGasMeterAlertEvent({ messages: "['h2s']" });
      const mockEvent = createMockGasMeterEvent();

      mockClickHouseService.query
        .mockResolvedValueOnce([{ total: 1 }])
        .mockResolvedValueOnce([
          {
            ...mockAlert,
            ...mockEvent,
          },
        ]);

      const options = {
        pageNum: 1,
        pageSize: 10,
        siteId: 'demo_demo_3eb55b6e-01af-4b73-8c9c-70dc9b854a2a',
        alertType: 'h2c-alert',
        startTime: '2025-11-20T00:00:00Z',
        endTime: '2025-11-20T23:59:59Z',
      };

      await service.findAllAlerts(options);

      expect(mockClickHouseService.query).toHaveBeenCalled();
    });
  });

  describe('handleDevicePushMessage', () => {
    it('should successfully process and push device data', async () => {
      const mockDevice = createMockGasDeviceWithMapping();
      const message = {
        content: Buffer.from(JSON.stringify(mockDevice)),
        fields: {},
        properties: {},
      };

      mockCmpOAuthService.callApi.mockResolvedValue({
        code: 10000,
        msg: 'success',
      });

      await service['handleDevicePushMessage'](message);

      expect(mockCmpOAuthService.callApi).toHaveBeenCalledWith(
        '/api/v1.0.0/measurementTypes/Confined_Space/devices',
        'POST',
        expect.any(Array),
      );
    });

    it('should handle array of devices', async () => {
      const mockDevices = [
        createMockGasDeviceWithMapping(),
        createMockGasDeviceWithMapping({ device_id: 'device-002' }),
      ];
      const message = {
        content: Buffer.from(JSON.stringify(mockDevices)),
        fields: {},
        properties: {},
      };

      mockCmpOAuthService.callApi.mockResolvedValue({
        code: 10000,
        msg: 'success',
      });

      await service['handleDevicePushMessage'](message);

      expect(mockCmpOAuthService.callApi).toHaveBeenCalledWith(
        '/api/v1.0.0/measurementTypes/Confined_Space/devices',
        'POST',
        expect.arrayContaining([
          expect.objectContaining({
            deviceSn: '0813163497',
          }),
          expect.objectContaining({
            deviceSn: 'device-002',
          }),
        ]),
      );
    });

    it('should throw BadRequestException for invalid device data', async () => {
      const invalidDevice = { device_id: '123' }; // Missing company_code
      const message = {
        content: Buffer.from(JSON.stringify(invalidDevice)),
        fields: {},
        properties: {},
      };

      await expect(service['handleDevicePushMessage'](message)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('handleMeasurementPushMessage', () => {
    it('should successfully process and push measurement data', async () => {
      const mockEvent = createMockGasMeterEvent();
      const message = {
        content: Buffer.from(JSON.stringify(mockEvent)),
        fields: {},
        properties: {},
      };

      mockCmpOAuthService.callApi.mockResolvedValue({
        code: 10000,
        msg: 'success',
      });

      await service['handleMeasurementPushMessage'](message);

      expect(mockCmpOAuthService.callApi).toHaveBeenCalledWith(
        '/api/v1.0.0/measurementTypes/Confined_Space/measurements',
        'POST',
        expect.any(Array),
      );
    });

    it('should create multiple measurement items from single event', async () => {
      const mockEvent = createMockGasMeterEvent({
        h2s_reading: 22,
        co_reading: 5,
        o2_reading: 20.9,
      });
      const message = {
        content: Buffer.from(JSON.stringify(mockEvent)),
        fields: {},
        properties: {},
      };

      mockCmpOAuthService.callApi.mockResolvedValue({
        code: 10000,
        msg: 'success',
      });

      await service['handleMeasurementPushMessage'](message);

      const callArgs = mockCmpOAuthService.callApi.mock.calls[0];
      const measurements = callArgs[2] as unknown[];
      expect(measurements.length).toBeGreaterThan(1); // Multiple measurements from one event
    });

    it('should skip null readings', async () => {
      const mockEvent = createMockGasMeterEvent({
        h2s_reading: 22,
        co_reading: null,
        o2_reading: null,
      });
      const message = {
        content: Buffer.from(JSON.stringify(mockEvent)),
        fields: {},
        properties: {},
      };

      mockCmpOAuthService.callApi.mockResolvedValue({
        code: 10000,
        msg: 'success',
      });

      await service['handleMeasurementPushMessage'](message);

      expect(mockCmpOAuthService.callApi).toHaveBeenCalled();
      const callArgs = mockCmpOAuthService.callApi.mock.calls[0];
      const measurements = callArgs[2] as unknown[];
      // Should have fewer items due to null readings
      expect(measurements.length).toBeLessThan(10);
    });

    it('should throw BadRequestException for invalid measurement data', async () => {
      const invalidEvent = { sn: '123' }; // Missing company_code
      const message = {
        content: Buffer.from(JSON.stringify(invalidEvent)),
        fields: {},
        properties: {},
      };

      await expect(
        service['handleMeasurementPushMessage'](message),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('handleAlertPushMessage', () => {
    it('should successfully process and push alert data', async () => {
      const mockAlert = createMockGasMeterAlertEvent();
      const mockEvent = createMockGasMeterEvent();

      const message = {
        content: Buffer.from(JSON.stringify(mockAlert)),
        fields: {},
        properties: {},
      };

      // Mock ClickHouse query to return related event
      mockClickHouseService.query.mockResolvedValue([mockEvent]);

      mockCmpOAuthService.callApi.mockResolvedValue({
        code: 10000,
        msg: 'success',
      });

      await service['handleAlertPushMessage'](message);

      expect(mockClickHouseService.query).toHaveBeenCalled(); // Join with events
      expect(mockCmpOAuthService.callApi).toHaveBeenCalledWith(
        '/api/v1.0.0/measurementTypes/Confined_Space/alerts',
        'POST',
        expect.any(Array),
      );
    });

    it('should map alert level correctly', async () => {
      const mockAlertLevel1 = createMockGasMeterAlertEvent({ level: '1' });
      const mockAlertLevel2 = createMockGasMeterAlertEvent({ level: '2' });
      const mockEvent = createMockGasMeterEvent();

      mockClickHouseService.query.mockResolvedValue([mockEvent]);
      mockCmpOAuthService.callApi.mockResolvedValue({
        code: 10000,
        msg: 'success',
      });

      // Test Level 1 (Major)
      const message1 = {
        content: Buffer.from(JSON.stringify(mockAlertLevel1)),
        fields: {},
        properties: {},
      };
      await service['handleAlertPushMessage'](message1);

      let callArgs = mockCmpOAuthService.callApi.mock.calls[0];
      let alerts = callArgs[2] as { alertLevel: number }[];
      expect(alerts[0].alertLevel).toBe(1); // Major

      mockCmpOAuthService.callApi.mockClear();

      // Test Level 2 (Critical)
      const message2 = {
        content: Buffer.from(JSON.stringify(mockAlertLevel2)),
        fields: {},
        properties: {},
      };
      mockClickHouseService.query.mockResolvedValue([mockEvent]);
      await service['handleAlertPushMessage'](message2);

      callArgs = mockCmpOAuthService.callApi.mock.calls[0];
      alerts = callArgs[2] as { alertLevel: number }[];
      expect(alerts[0].alertLevel).toBe(2); // Critical
    });

    it('should parse alert messages correctly', async () => {
      const mockAlertH2S = createMockGasMeterAlertEvent({
        messages: "['h2s']",
      });
      const mockEvent = createMockGasMeterEvent({ h2s_reading: 25 });

      mockClickHouseService.query.mockResolvedValue([mockEvent]);
      mockCmpOAuthService.callApi.mockResolvedValue({
        code: 10000,
        msg: 'success',
      });

      const message = {
        content: Buffer.from(JSON.stringify(mockAlertH2S)),
        fields: {},
        properties: {},
      };

      await service['handleAlertPushMessage'](message);

      const callArgs = mockCmpOAuthService.callApi.mock.calls[0];
      const alerts = callArgs[2] as { alertType: string; alertNum: number }[];
      expect(alerts[0].alertType).toBe('h2s'); // PushAlertType.H2S_ALERT
      expect(alerts[0].alertNum).toBe(25); // h2s_reading
    });

    it('should set thresholds correctly for greaterThan operator', async () => {
      const mockAlert = createMockGasMeterAlertEvent({
        break_rule_operator: 'greaterThan',
        break_rule_value: 22,
      });
      const mockEvent = createMockGasMeterEvent();

      mockClickHouseService.query.mockResolvedValue([mockEvent]);
      mockCmpOAuthService.callApi.mockResolvedValue({
        code: 10000,
        msg: 'success',
      });

      const message = {
        content: Buffer.from(JSON.stringify(mockAlert)),
        fields: {},
        properties: {},
      };

      await service['handleAlertPushMessage'](message);

      const callArgs = mockCmpOAuthService.callApi.mock.calls[0];
      const alerts = callArgs[2] as {
        thresholdMax: number;
        thresholdMin: number;
      }[];
      expect(alerts[0].thresholdMax).toBe(22);
      expect(alerts[0].thresholdMin).toBe(0);
    });

    it('should set thresholds correctly for lessThan operator', async () => {
      const mockAlert = createMockGasMeterAlertEvent({
        messages: "['o2']",
        break_rule_operator: 'lessThan',
        break_rule_value: 19.5,
      });
      const mockEvent = createMockGasMeterEvent({ o2_reading: 18 });

      mockClickHouseService.query.mockResolvedValue([mockEvent]);
      mockCmpOAuthService.callApi.mockResolvedValue({
        code: 10000,
        msg: 'success',
      });

      const message = {
        content: Buffer.from(JSON.stringify(mockAlert)),
        fields: {},
        properties: {},
      };

      await service['handleAlertPushMessage'](message);

      const callArgs = mockCmpOAuthService.callApi.mock.calls[0];
      const alerts = callArgs[2] as {
        thresholdMax: number;
        thresholdMin: number;
      }[];
      expect(alerts[0].thresholdMax).toBe(Number.MAX_SAFE_INTEGER);
      expect(alerts[0].thresholdMin).toBe(19.5);
    });

    it('should throw BadRequestException for invalid alert data', async () => {
      const invalidAlert = { id: '123' }; // Missing company_code
      const message = {
        content: Buffer.from(JSON.stringify(invalidAlert)),
        fields: {},
        properties: {},
      };

      await expect(service['handleAlertPushMessage'](message)).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
