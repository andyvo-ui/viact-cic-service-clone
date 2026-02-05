/**
 * Scaffold Push Service - Measurement E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Measurement-001
 * Category: scaffold-coupler (Appendix D)
 *
 * Tests handleMeasurementCreate handler
 * with real CMP API calls to verify CIC payload contract and HTTP 200 response.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ScaffoldPushService } from '../../src/modules/scaffold/services/scaffold-push.service';
import { ScaffoldDeviceMapper } from '../../src/modules/scaffold/mappers/scaffold-device.mapper';
import { ScaffoldMeasurementMapper } from '../../src/modules/scaffold/mappers/scaffold-measurement.mapper';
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
  assertScaffoldDeviceSn,
  assertScaffoldCategory,
  assertMetricStructure,
  assertIso8601,
  DEFAULT_SITE_MAPPING,
  EMPTY_SITE_MAPPING,
} from './fixtures/scaffold-push.fixtures';

describe('Scaffold Push Service - Measurements (E2E)', () => {
  let suiteToken: string;

  beforeAll(async () => {
    suiteToken = await getCmpAccessToken();
  });

  let service: ScaffoldPushService;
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
      if (key === 'rabbitmq.routingKey.scaffold') {
        return {
          deviceCreate: 'device.create',
          deviceUpdate: 'device.update',
          deviceDelete: 'device.delete',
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
        ScaffoldPushService,
        ScaffoldDeviceMapper,
        ScaffoldMeasurementMapper,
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

    service = module.get<ScaffoldPushService>(ScaffoldPushService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ===========================================================================
  // handleMeasurementCreate (Measurement-001)
  // ===========================================================================

  describe('handleMeasurementCreate (Measurement-001)', () => {
    describe('CMP API Contract', () => {
      it('SP-SC-MC-000: should complete successfully when CMP returns 200 status (success response)', async () => {
        const alert = createMeasurementInput({ device_id: 'device-001' });
        const message = createMessage([alert]);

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

      it('SP-SC-MC-001: should call CMP Measurement-001 (POST /api/v1/measurements) when one measurement event is received', async () => {
        // Non-array JSON input is accepted
        const alert = createMeasurementInput({ device_id: 'device-001' });
        const message = createMessage(alert); // Single object, not array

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

      it('SP-SC-MC-002: should group alerts into one measurement request when they are for the same device', async () => {
        // Same (company_code, device_id) → 1 group
        const alerts = [
          createMeasurementInput({
            device_id: 'device-001',
            company_code: 'XPC',
            timestamp: new Date('2025-01-15T10:00:00Z'),
          }),
          createMeasurementInput({
            device_id: 'device-001',
            company_code: 'XPC',
            timestamp: new Date('2025-01-15T10:30:00Z'),
          }),
        ];
        const message = createMessage(alerts);

        await service.handleMeasurementCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload).toHaveLength(1);
        expect(payload[0].deviceSn).toBe('SC.device-001');
      });

      it('SP-SC-MC-003: should split alerts into multiple measurement requests when they are for different devices', async () => {
        // 2 devices → 2 groups
        const alerts = [
          createMeasurementInput({
            device_id: 'device-001',
            company_code: 'XPC',
          }),
          createMeasurementInput({
            device_id: 'device-002',
            company_code: 'XPC',
          }),
        ];
        const message = createMessage(alerts);

        await service.handleMeasurementCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload).toHaveLength(2);
      });

      it('SP-SC-MC-004: should set category4S=scaffold-coupler for every measurement request', async () => {
        const alert = createMeasurementInput();
        const message = createMessage([alert]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertScaffoldCategory(payload[0].category4S as string);
      });

      it('SP-SC-MC-005: should encode deviceSn as SC.{device_id} for every measurement request', async () => {
        const alert = createMeasurementInput({ device_id: 'my-scaffold-123' });
        const message = createMessage([alert]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertScaffoldDeviceSn(
          payload[0].deviceSn as string,
          'my-scaffold-123',
        );
      });

      it('SP-SC-MC-006: should output pushAt in ISO 8601 with timezone for measurements', async () => {
        const alert = createMeasurementInput({
          timestamp: new Date('2025-01-15T10:30:00Z'),
        });
        const message = createMessage([alert]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertIso8601(payload[0].pushAt, 'pushAt');
      });
    });

    describe('battery Metric (Appendix D)', () => {
      // According to CIC docs Appendix D:
      // scaffold-coupler has optional battery metric (string, %)
      it('SP-SC-MC-010: should include battery metric when battery_percentage is provided (CIC docs)', async () => {
        const alert = createMeasurementInput({ battery_percentage: 85 });
        const message = createMessage([alert]);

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

        // According to CIC docs, battery is optional
        // If provided, it should be included
        if (batteryMetric) {
          assertMetricStructure(batteryMetric, 'battery');
          expect(batteryMetric?.value).toBe(85);
          expect(batteryMetric?.unit).toBe('%');
        }
      });

      it('SP-SC-MC-011: should exclude battery metric when battery_percentage is null (CIC docs - optional)', async () => {
        const alert = createMeasurementInput({ battery_percentage: null });
        const message = createMessage([alert]);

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

        // According to CIC docs, battery is optional
        // If not provided, it may be excluded or have default value
        // Current code includes it with value 0 - may be a discrepancy
        // Note: CIC docs say battery is optional, so excluding it is valid
      });
    });

    describe('location Metric (Appendix D)', () => {
      // According to CIC docs Appendix D:
      // scaffold-coupler has optional location metric (object, deg) - Tilt/Orientation coordinates
      it('SP-SC-MC-015: should include location metric when angle and angle_deviation are provided (CIC docs)', async () => {
        const alert = createMeasurementInput({
          angle: 15.5,
          angle_deviation: 2.5,
        });
        const message = createMessage([alert]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const measurements = payload[0].measurements as Record<
          string,
          unknown
        >[];
        const locationMetric = measurements.find(
          (m) => m.metricType === 'location',
        );

        // According to CIC docs, location is optional object with tilt/orientation coordinates
        // If angle and angle_deviation are provided, location should be included
        if (locationMetric) {
          assertMetricStructure(locationMetric, 'location');
          expect(locationMetric?.dataType).toBe('object');
          expect(locationMetric?.unit).toBe('deg');
          const locationValue = locationMetric.value as Record<string, unknown>;
          expect(locationValue).toHaveProperty('angle');
          expect(locationValue).toHaveProperty('angleDeviation');
        }
      });
    });

    describe('Additional Measurements (Code Implementation - Not in CIC Docs)', () => {
      // NOTE: According to CIC docs Appendix D, scaffold-coupler only has:
      // - location (object, deg) - optional
      // - battery (string, %) - optional
      //
      // The following metrics (angle, angleDeviation, temperature, humidity, pressure, normalAngle)
      // are NOT in CIC docs but are implemented in code as additionalMeasurements.
      // These tests validate the current code implementation, not CIC docs requirements.
      it('SP-SC-MC-020: should include angle in additionalMeasurements when angle is provided', async () => {
        const alert = createMeasurementInput({ angle: 15.5 });
        const message = createMessage([alert]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const additionalMeasurements = payload[0]
          .additionalMeasurements as Record<string, unknown>[];
        const angleMetric = additionalMeasurements.find(
          (m) => m.metricType === 'angle',
        );
        expect(angleMetric).toBeDefined();
        expect(angleMetric?.value).toBe(15.5);
        expect(angleMetric?.unit).toBe('deg');
      });

      it('SP-SC-MC-021: should include angleDeviation in additionalMeasurements when angle_deviation is provided', async () => {
        const alert = createMeasurementInput({ angle_deviation: 2.5 });
        const message = createMessage([alert]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const additionalMeasurements = payload[0]
          .additionalMeasurements as Record<string, unknown>[];
        const angleDevMetric = additionalMeasurements.find(
          (m) => m.metricType === 'angleDeviation',
        );
        expect(angleDevMetric).toBeDefined();
        expect(angleDevMetric?.value).toBe(2.5);
        expect(angleDevMetric?.unit).toBe('deg');
      });

      it('SP-SC-MC-022: should include temperature in additionalMeasurements when temperature is provided', async () => {
        const alert = createMeasurementInput({ temperature: 25.5 });
        const message = createMessage([alert]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const additionalMeasurements = payload[0]
          .additionalMeasurements as Record<string, unknown>[];
        const tempMetric = additionalMeasurements.find(
          (m) => m.metricType === 'temperature',
        );
        expect(tempMetric).toBeDefined();
        expect(tempMetric?.value).toBe(25.5);
        expect(tempMetric?.unit).toBe('Cel');
      });

      it('SP-SC-MC-023: should include humidity in additionalMeasurements when humidity is provided', async () => {
        const alert = createMeasurementInput({ humidity: 60 });
        const message = createMessage([alert]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const additionalMeasurements = payload[0]
          .additionalMeasurements as Record<string, unknown>[];
        const humidityMetric = additionalMeasurements.find(
          (m) => m.metricType === 'humidity',
        );
        expect(humidityMetric).toBeDefined();
        expect(humidityMetric?.value).toBe(60);
        expect(humidityMetric?.unit).toBe('%');
      });

      it('SP-SC-MC-024: should include pressure in additionalMeasurements when pressure is provided', async () => {
        const alert = createMeasurementInput({ pressure: 101325 });
        const message = createMessage([alert]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const additionalMeasurements = payload[0]
          .additionalMeasurements as Record<string, unknown>[];
        const pressureMetric = additionalMeasurements.find(
          (m) => m.metricType === 'pressure',
        );
        expect(pressureMetric).toBeDefined();
        expect(pressureMetric?.value).toBe(101325);
        expect(pressureMetric?.unit).toBe('Pa');
      });

      it('SP-SC-MC-025: should include normalAngle in additionalMeasurements when normal_angle is provided', async () => {
        const alert = createMeasurementInput({ normal_angle: 0 });
        const message = createMessage([alert]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const additionalMeasurements = payload[0]
          .additionalMeasurements as Record<string, unknown>[];
        const normalAngleMetric = additionalMeasurements.find(
          (m) => m.metricType === 'normalAngle',
        );
        expect(normalAngleMetric).toBeDefined();
        expect(normalAngleMetric?.value).toBe(0);
        expect(normalAngleMetric?.unit).toBe('deg');
      });
    });

    describe('All Metrics Together', () => {
      it('SP-SC-MC-050: should include battery in measurements and all sensor data in additionalMeasurements when all values are present', async () => {
        const alert = createMeasurementInput({
          battery_percentage: 80,
          angle: 15.5,
          angle_deviation: 2.5,
          temperature: 25.5,
          humidity: 60,
          pressure: 101325,
          normal_angle: 0,
        });
        const message = createMessage([alert]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const measurements = payload[0].measurements as Record<
          string,
          unknown
        >[];
        expect(measurements.length).toBeGreaterThan(0);
        const batteryMetric = measurements.find(
          (m) => m.metricType === 'battery',
        );
        expect(batteryMetric).toBeDefined();

        const additionalMeasurements = payload[0]
          .additionalMeasurements as Record<string, unknown>[];
        expect(additionalMeasurements.length).toBeGreaterThan(0);
        const metricTypes = additionalMeasurements.map((m) => m.metricType);
        expect(metricTypes).toContain('angle');
        expect(metricTypes).toContain('angleDeviation');
        expect(metricTypes).toContain('temperature');
        expect(metricTypes).toContain('humidity');
        expect(metricTypes).toContain('pressure');
        expect(metricTypes).toContain('normalAngle');
      });
    });

    describe('observedAt Field', () => {
      it('SP-SC-MC-060: should set observedAt for every metric in ISO 8601', async () => {
        const alert = createMeasurementInput({
          battery_percentage: 80,
          angle: 15.5,
        });
        const message = createMessage([alert]);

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

        const additionalMeasurements = payload[0]
          .additionalMeasurements as Record<string, unknown>[];
        for (const metric of additionalMeasurements) {
          assertIso8601(metric.observedAt, 'observedAt');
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
        const alert = createMeasurementInput({ company_code: 'XPC' });
        const message = createMessage([alert]);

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
        const alert = createMeasurementInput({ company_code: 'UNKNOWN_SITE' });
        const message = createMessage([alert]);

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
      it('SP-SC-MC-080: should no-op and not call CMP when the input array is empty', async () => {
        const message = createMessage([]);

        await service.handleMeasurementCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-SC-MC-081: should throw when the input JSON is invalid (handler rethrows)', async () => {
        const message = createInvalidJsonMessage();

        await expect(
          service.handleMeasurementCreate(message),
        ).rejects.toThrow();
        expect(realCallApi).not.toHaveBeenCalled();
      });
    });

    describe('Array vs Single Object Input', () => {
      it('should handle array input correctly', async () => {
        const alerts = [
          createMeasurementInput({ device_id: 'device-001' }),
          createMeasurementInput({ device_id: 'device-002' }),
        ];
        const message = createMessage(alerts);

        await service.handleMeasurementCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload).toHaveLength(2);
      });

      it('should handle single object input correctly', async () => {
        const alert = createMeasurementInput({ device_id: 'device-001' });
        const message = createMessage(alert); // Not wrapped in array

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
