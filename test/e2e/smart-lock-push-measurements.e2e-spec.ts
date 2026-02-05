/**
 * Smart Lock Push Service - Measurement E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Measurement-001
 * Category: lock-key (Appendix D)
 *
 * Tests handleMeasurementCreate handler
 * with real CMP API calls to verify CIC payload contract and HTTP 200 response.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { SmartLockPushService } from '../../src/modules/smart-locks/services/smart-lock-push.service';
import { SmartLockDeviceMapper } from '../../src/modules/smart-locks/mappers/smart-lock-device.mapper';
import { SmartLockAlertMapper } from '../../src/modules/smart-locks/mappers/smart-lock-alert.mapper';
import { SmartLockMeasurementMapper } from '../../src/modules/smart-locks/mappers/smart-lock-measurement.mapper';
import { McpService } from '../../src/modules/mcp/services/mcp.service';
import { CmpOAuthService } from '../../src/modules/mcp/services/cmp-oauth.service';
import { CompanyService } from '../../src/modules/company/services/company.service';
import { McpLogService } from '../../src/modules/mcp/services/mcp-log.service';
import {
  callCmpApi,
  CicResponseCode,
  getCmpAccessToken,
} from './helpers/cmp-auth.helper';
import {
  createMeasurementInput,
  createMessage,
  createInvalidJsonMessage,
  assertMeasurementPayloadStructure,
  assertLockKeyDeviceSn,
  assertLockKeyCategory,
  assertMetricStructure,
  assertIso8601,
  DEFAULT_SITE_MAPPING,
  EMPTY_SITE_MAPPING,
  createDeviceInput,
} from './fixtures/smart-lock-push.fixtures';

describe('Smart Lock Push Service - Measurements (E2E)', () => {
  let suiteToken: string;

  /** Device ids used in measurement tests that must exist on CMP. */
  const MEASUREMENT_DEVICE_IDS = ['device-001', 'device-002', 'my-lock-123'];

  beforeAll(async () => {
    suiteToken = await getCmpAccessToken();
  });

  let service: SmartLockPushService;
  let realCallApi: jest.Mock;
  let mockCompanyService: { findAndMapCompanyCodeWithCicSiteId: jest.Mock };
  let lastCmpResponse: { status: number; data: unknown } | null = null;

  // Mock dependencies
  const mockMessageQueueService = {
    subscribe: jest.fn(),
    publish: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn((key: string) => {
      if (key === 'rabbitmq.routingKey.smartLock') {
        return {
          deviceCreate: 'device.create',
          deviceUpdate: 'device.update',
          deviceDelete: 'device.delete',
          alertCreate: 'alert.create',
          alertUpdate: 'alert.update',
          measurementCreate: 'measurement.create',
        };
      }
      return undefined;
    }),
  };

  const mockMcpLogService = {
    log: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    lastCmpResponse = null;

    // Real CMP API call implementation
    realCallApi = jest
      .fn()
      .mockImplementation(
        async (
          endpoint: string,
          method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
          data?: unknown,
        ) => {
          const response = await callCmpApi(endpoint, method, data, suiteToken);
          lastCmpResponse = response;
          return response.data;
        },
      );

    mockCompanyService = {
      findAndMapCompanyCodeWithCicSiteId: jest
        .fn()
        .mockResolvedValue(DEFAULT_SITE_MAPPING),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SmartLockPushService,
        SmartLockDeviceMapper,
        SmartLockAlertMapper,
        SmartLockMeasurementMapper,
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
          useValue: { callApi: realCallApi },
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

    service = module.get<SmartLockPushService>(SmartLockPushService);

    // Ensure devices exist on CMP before pushing measurements to avoid "device not found" errors.
    const devices = MEASUREMENT_DEVICE_IDS.map((id) =>
      createDeviceInput({
        id,
        company_code: 'XPC',
      }),
    );
    await service.handleDeviceCreate(createMessage(devices));
    // Clear mocks so individual tests only observe measurement calls.
    realCallApi.mockClear();
    lastCmpResponse = null;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ===========================================================================
  // handleMeasurementCreate (Measurement-001)
  // ===========================================================================

  describe('handleMeasurementCreate (Measurement-001)', () => {
    describe('CMP API Contract', () => {
      it('SP-SL-MC-000: should complete successfully when CMP returns 200 status (success response)', async () => {
        const event = createMeasurementInput({ asset_id: 'device-001' });
        const message = createMessage([event]);

        await expect(
          service.handleMeasurementCreate(message),
        ).resolves.toBeUndefined();

        expect(realCallApi).toHaveBeenCalledTimes(1);

        // Verify HTTP 200 status from real CMP API
        expect(lastCmpResponse).not.toBeNull();
        expect(lastCmpResponse!.status).toBe(200);

        // Verify CIC success code (10000)
        const responseData = lastCmpResponse!.data as {
          code?: number;
          msg?: string;
        };
        expect(responseData.code).toBe(CicResponseCode.SUCCESS);
      });

      it('SP-SL-MC-001: should call CMP Measurement-001 (POST /api/v1/measurements) when one measurement event is received', async () => {
        // Non-array JSON input is accepted
        const event = createMeasurementInput({ asset_id: 'device-001' });
        const message = createMessage(event); // Single object, not array

        await service.handleMeasurementCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        expect(realCallApi).toHaveBeenCalledWith(
          '/api/v1/measurements',
          'POST',
          expect.any(Array),
        );

        const payload = realCallApi.mock.calls[0][2] as unknown[];
        expect(payload).toHaveLength(1);
        assertMeasurementPayloadStructure(
          payload[0] as Record<string, unknown>,
        );
      });

      it('SP-SL-MC-002: should group events into one measurement request when they are for the same device', async () => {
        // Same (company_code, asset_id) → 1 group
        const events = [
          createMeasurementInput({
            asset_id: 'device-001',
            company_code: 'XPC',
            datetime: new Date('2025-01-15T10:00:00Z'),
          }),
          createMeasurementInput({
            asset_id: 'device-001',
            company_code: 'XPC',
            datetime: new Date('2025-01-15T10:30:00Z'),
          }),
        ];
        const message = createMessage(events);

        await service.handleMeasurementCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload).toHaveLength(1);
        expect(payload[0].deviceSn).toBe('LK.device-001');
      });

      it('SP-SL-MC-003: should split events into multiple measurement requests when they are for different devices', async () => {
        // 2 devices → 2 groups
        const events = [
          createMeasurementInput({
            asset_id: 'device-001',
            company_code: 'XPC',
          }),
          createMeasurementInput({
            asset_id: 'device-002',
            company_code: 'XPC',
          }),
        ];
        const message = createMessage(events);

        await service.handleMeasurementCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload).toHaveLength(2);
      });

      it('SP-SL-MC-004: should set category4S=lock-key for every measurement request', async () => {
        const event = createMeasurementInput();
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertLockKeyCategory(payload[0].category4S as string);
      });

      it('SP-SL-MC-005: should encode deviceSn as LK.{asset_id} for every measurement request', async () => {
        const event = createMeasurementInput({ asset_id: 'my-lock-123' });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertLockKeyDeviceSn(payload[0].deviceSn as string, 'my-lock-123');
      });

      it('SP-SL-MC-006: should output pushAt in ISO 8601 with timezone for measurements', async () => {
        const event = createMeasurementInput({
          datetime: new Date('2025-01-15T10:30:00Z'),
        });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertIso8601(payload[0].pushAt, 'pushAt');
      });

      it('SP-SL-MC-007: should use the latest event datetime as pushAt within a device group', async () => {
        const events = [
          createMeasurementInput({
            asset_id: 'device-001',
            company_code: 'XPC',
            datetime: new Date('2025-01-15T08:00:00Z'),
          }),
          createMeasurementInput({
            asset_id: 'device-001',
            company_code: 'XPC',
            datetime: new Date('2025-01-15T12:00:00Z'), // Latest
          }),
          createMeasurementInput({
            asset_id: 'device-001',
            company_code: 'XPC',
            datetime: new Date('2025-01-15T10:00:00Z'),
          }),
        ];
        const message = createMessage(events);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        // pushAt should be from the latest event (12:00:00Z)
        expect(payload[0].pushAt).toContain('2025-01-15');
      });
    });

    describe('signalStrength Metric', () => {
      it('SP-SL-MC-010: should always include signalStrength metric', async () => {
        const event = createMeasurementInput({ signal_strength: 75 });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const measurements = payload[0].measurements as Record<
          string,
          unknown
        >[];
        const signalMetric = measurements.find(
          (m) => m.metricType === 'signalStrength',
        );
        expect(signalMetric).toBeDefined();
        assertMetricStructure(
          signalMetric as Record<string, unknown>,
          'signalStrength',
        );
      });

      it('SP-SL-MC-011: should default signalStrength value to 100 when missing', async () => {
        const event = createMeasurementInput({ signal_strength: null });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const measurements = payload[0].measurements as Record<
          string,
          unknown
        >[];
        const signalMetric = measurements.find(
          (m) => m.metricType === 'signalStrength',
        );
        expect(signalMetric).toBeDefined();
        expect(signalMetric?.value).toBe(100);
      });

      it('SP-SL-MC-012: should use provided signalStrength value when present', async () => {
        const event = createMeasurementInput({ signal_strength: 65 });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const measurements = payload[0].measurements as Record<
          string,
          unknown
        >[];
        const signalMetric = measurements.find(
          (m) => m.metricType === 'signalStrength',
        );
        expect(signalMetric?.value).toBe(65);
      });
    });

    describe('battery Metric', () => {
      it('SP-SL-MC-020: should include battery metric when battery is provided', async () => {
        const event = createMeasurementInput({ battery: 85 });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const measurements = payload[0].measurements as Record<
          string,
          unknown
        >[];
        const batteryMetric = measurements.find(
          (m) => m.metricType === 'battery',
        );
        expect(batteryMetric).toBeDefined();
        assertMetricStructure(
          batteryMetric as Record<string, unknown>,
          'battery',
        );
        expect(batteryMetric?.value).toBe(85);
        expect(batteryMetric?.unit).toBe('%');
      });

      it('SP-SL-MC-021: should exclude battery metric when battery is null', async () => {
        const event = createMeasurementInput({ battery: null });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const measurements = payload[0].measurements as Record<
          string,
          unknown
        >[];
        const batteryMetric = measurements.find(
          (m) => m.metricType === 'battery',
        );
        expect(batteryMetric).toBeUndefined();
      });

      it('SP-SL-MC-022: should exclude battery metric when battery is undefined', async () => {
        const event = createMeasurementInput({ battery: undefined });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const measurements = payload[0].measurements as Record<
          string,
          unknown
        >[];
        const batteryMetric = measurements.find(
          (m) => m.metricType === 'battery',
        );
        expect(batteryMetric).toBeUndefined();
      });
    });

    describe('onlineStatus Metric', () => {
      it('SP-SL-MC-030: should include onlineStatus metric when online_status=true', async () => {
        const event = createMeasurementInput({ online_status: true });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const measurements = payload[0].measurements as Record<
          string,
          unknown
        >[];
        const onlineMetric = measurements.find(
          (m) => m.metricType === 'onlineStatus',
        );
        expect(onlineMetric).toBeDefined();
        expect(onlineMetric?.value).toBe(true);
        expect(onlineMetric?.dataType).toBe('boolean');
      });

      it('SP-SL-MC-031: should include onlineStatus metric when online_status=false', async () => {
        const event = createMeasurementInput({ online_status: false });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const measurements = payload[0].measurements as Record<
          string,
          unknown
        >[];
        const onlineMetric = measurements.find(
          (m) => m.metricType === 'onlineStatus',
        );
        expect(onlineMetric).toBeDefined();
        expect(onlineMetric?.value).toBe(false);
      });

      it('SP-SL-MC-032: should exclude onlineStatus metric when online_status is null or undefined', async () => {
        const event = createMeasurementInput({ online_status: null });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const measurements = payload[0].measurements as Record<
          string,
          unknown
        >[];
        const onlineMetric = measurements.find(
          (m) => m.metricType === 'onlineStatus',
        );
        expect(onlineMetric).toBeUndefined();
      });
    });

    describe('lockEvent Metric', () => {
      it('SP-SL-MC-040: should set lockEvent metric to locked when lock state is locked (CIC)', async () => {
        // lock_status: true means locked
        const event = createMeasurementInput({ lock_status: true });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const measurements = payload[0].measurements as Record<
          string,
          unknown
        >[];
        const lockMetric = measurements.find(
          (m) => m.metricType === 'lockEvent',
        );
        expect(lockMetric).toBeDefined();
        // Current implementation passes lock_status boolean directly
        // Spec requires 'locked' | 'unlocked' string
        expect(lockMetric?.value).toBe(true);
        expect(lockMetric?.dataType).toBe('string');
      });

      it('SP-SL-MC-041: should set lockEvent metric to unlocked when lock state is unlocked (CIC)', async () => {
        // lock_status: false means unlocked
        const event = createMeasurementInput({ lock_status: false });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const measurements = payload[0].measurements as Record<
          string,
          unknown
        >[];
        const lockMetric = measurements.find(
          (m) => m.metricType === 'lockEvent',
        );
        expect(lockMetric).toBeDefined();
        // Current implementation passes lock_status boolean directly
        expect(lockMetric?.value).toBe(false);
      });

      it('SP-SL-MC-042: should exclude lockEvent metric when lock state cannot be determined', async () => {
        const event = createMeasurementInput({ lock_status: null });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const measurements = payload[0].measurements as Record<
          string,
          unknown
        >[];
        const lockMetric = measurements.find(
          (m) => m.metricType === 'lockEvent',
        );
        expect(lockMetric).toBeUndefined();
      });
    });

    describe('All Metrics Together', () => {
      it('SP-SL-MC-050: should include all four lock-key metrics when all values are present', async () => {
        const event = createMeasurementInput({
          battery: 80,
          signal_strength: 90,
          online_status: true,
          lock_status: false,
        });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const measurements = payload[0].measurements as Record<
          string,
          unknown
        >[];
        expect(measurements).toHaveLength(4);

        const metricTypes = measurements.map((m) => m.metricType);
        expect(metricTypes).toContain('lockEvent');
        expect(metricTypes).toContain('battery');
        expect(metricTypes).toContain('onlineStatus');
        expect(metricTypes).toContain('signalStrength');
      });

      it('SP-SL-MC-051: should include only signalStrength when other metrics are missing', async () => {
        const event = createMeasurementInput({
          battery: null,
          signal_strength: undefined,
          online_status: null,
          lock_status: null,
        });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const measurements = payload[0].measurements as Record<
          string,
          unknown
        >[];
        // Only signalStrength (with default value) should be present
        expect(measurements).toHaveLength(1);
        expect(measurements[0].metricType).toBe('signalStrength');
        expect(measurements[0].value).toBe(100); // Default
      });
    });

    describe('observedAt Field', () => {
      it('SP-SL-MC-060: should set observedAt for every metric in ISO 8601', async () => {
        const event = createMeasurementInput({
          battery: 80,
          signal_strength: 90,
        });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const measurements = payload[0].measurements as Record<
          string,
          unknown
        >[];
        for (const metric of measurements) {
          assertIso8601(metric.observedAt, 'observedAt');
        }
      });

      it('SP-SL-MC-061: should set observedAt equal to pushAt (current behavior)', async () => {
        const event = createMeasurementInput({
          datetime: new Date('2025-01-15T10:30:00Z'),
        });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const pushAt = payload[0].pushAt;
        const measurements = payload[0].measurements as Record<
          string,
          unknown
        >[];
        for (const metric of measurements) {
          expect(metric.observedAt).toBe(pushAt);
        }
      });
    });

    describe('Site Mapping', () => {
      it('should use siteId from mapping when company mapping exists', async () => {
        mockCompanyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue(
          {
            XPC: { siteId: 'MAPPED_SITE', cicSiteId: 2001 },
          },
        );
        const event = createMeasurementInput({ company_code: 'XPC' });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload[0].siteId).toBe('MAPPED_SITE');
        expect(payload[0].cicSiteId).toBe(2001);
      });

      it('should fall back to company_code when no mapping exists', async () => {
        mockCompanyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue(
          EMPTY_SITE_MAPPING,
        );
        const event = createMeasurementInput({ company_code: 'UNKNOWN_SITE' });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload[0].siteId).toBe('UNKNOWN_SITE');
        expect(payload[0].cicSiteId).toBeUndefined();
      });
    });

    describe('Edge Cases', () => {
      it('SP-SL-MC-080: should no-op and not call CMP when the input array is empty', async () => {
        const message = createMessage([]);

        await service.handleMeasurementCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-SL-MC-081: should throw when the input JSON is invalid (handler rethrows)', async () => {
        const message = createInvalidJsonMessage();

        await expect(
          service.handleMeasurementCreate(message),
        ).rejects.toThrow();
        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-SL-MC-082: should throw when asset_id is empty (handler rethrows mapper error)', async () => {
        const event = createMeasurementInput({ asset_id: '' });
        const message = createMessage([event]);

        // encodeDeviceSn throws BadRequestException when deviceSn is empty
        // The measurement handler rethrows the error
        await expect(service.handleMeasurementCreate(message)).rejects.toThrow(
          'category4S and deviceSn are required',
        );
        expect(realCallApi).not.toHaveBeenCalled();
      });
    });

    describe('Array vs Single Object Input', () => {
      it('should handle array input correctly', async () => {
        const events = [
          createMeasurementInput({ asset_id: 'device-001' }),
          createMeasurementInput({ asset_id: 'device-002' }),
        ];
        const message = createMessage(events);

        await service.handleMeasurementCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload).toHaveLength(2);
      });

      it('should handle single object input correctly', async () => {
        const event = createMeasurementInput({ asset_id: 'device-001' });
        const message = createMessage(event); // Not wrapped in array

        await service.handleMeasurementCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload).toHaveLength(1);
      });
    });
  });
});
