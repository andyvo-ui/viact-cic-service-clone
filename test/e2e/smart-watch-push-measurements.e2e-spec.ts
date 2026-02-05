/**
 * Smart Watch Push Service - Measurement E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Measurement-001
 * Category: smart-monitoring-device (Appendix D)
 *
 * Tests handleMeasurementCreate handler
 * with real CMP API calls to verify CIC payload contract and HTTP 200 response.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { SmartWatchPushService } from '../../src/modules/smart-watches/services/smart-watch-push.service';
import { SmartWatchDeviceMapper } from '../../src/modules/smart-watches/mappers/smart-watch-device.mapper';
import { SmartWatchAlertMapper } from '../../src/modules/smart-watches/mappers/smart-watch-alert.mapper';
import { SmartWatchMeasurementMapper } from '../../src/modules/smart-watches/mappers/smart-watch-measurement.mapper';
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
  createDeviceInput,
  createMessage,
  createInvalidJsonMessage,
  assertMeasurementPayloadStructure,
  assertSmartMonitoringDeviceSn,
  assertSmartMonitoringCategory,
  assertMetricTypeMapping,
  assertIso8601,
  DEFAULT_SITE_MAPPING,
  EMPTY_SITE_MAPPING,
} from './fixtures/smart-watch-push.fixtures';
import moment from 'moment-timezone';

/** Shared device sn created in beforeEach; use for measurements so CMP has the device. */
const SHARED_WATCH_SN = `watch-e2e-shared-${moment().format('YYYYMMDDHHmmssSSS')}`;

describe('Smart Watch Push Service - Measurements (E2E)', () => {
  let suiteToken: string;

  beforeAll(async () => {
    suiteToken = await getCmpAccessToken();
  });

  let service: SmartWatchPushService;
  let realCallApi: jest.Mock;
  let mockCompanyService: { findAndMapCompanyCodeWithCicSiteId: jest.Mock };
  let lastCmpResponse: { status: number; data: unknown } | null = null;

  const mockMessageQueueService = {
    subscribe: jest.fn(),
    publish: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn((key: string) => {
      if (key === 'rabbitmq.routingKey.smartWatch') {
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
        SmartWatchPushService,
        SmartWatchDeviceMapper,
        SmartWatchAlertMapper,
        SmartWatchMeasurementMapper,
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

    service = module.get<SmartWatchPushService>(SmartWatchPushService);

    const device = createDeviceInput({
      id: SHARED_WATCH_SN,
      company_code: 'XPC',
    });
    await service.handleDeviceCreate(createMessage([device]));
    realCallApi.mockClear();
    lastCmpResponse = null;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('handleMeasurementCreate (Measurement-001)', () => {
    describe('CMP API Contract', () => {
      it('SP-SW-MC-000: should complete successfully when CMP returns 200 status (success response)', async () => {
        const event = createMeasurementInput({ sn: SHARED_WATCH_SN });
        const message = createMessage([event]);

        await expect(
          service.handleMeasurementCreate(message),
        ).resolves.toBeUndefined();

        expect(realCallApi).toHaveBeenCalledTimes(1);
        expect(lastCmpResponse).not.toBeNull();
        expect(lastCmpResponse!.status).toBe(200);
        const responseData = lastCmpResponse!.data as {
          code?: number;
          msg?: string;
        };
        expect(responseData.code).toBe(CicResponseCode.SUCCESS);
      });

      it('SP-SW-MC-001: should call CMP Measurement-001 (POST /api/v1/measurements) when one measurement event is received', async () => {
        const event = createMeasurementInput({ sn: SHARED_WATCH_SN });
        const message = createMessage(event);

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

      it('SP-SW-MC-002: should group events into one measurement request when same (company_code, sn)', async () => {
        const events = [
          createMeasurementInput({
            sn: SHARED_WATCH_SN,
            company_code: 'XPC',
            timestamp: new Date('2025-01-15T10:00:00Z'),
          }),
          createMeasurementInput({
            sn: SHARED_WATCH_SN,
            company_code: 'XPC',
            timestamp: new Date('2025-01-15T10:30:00Z'),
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
        expect(payload[0].deviceSn).toBe(`SM.${SHARED_WATCH_SN}`);
      });

      it('SP-SW-MC-003: should split into multiple measurement requests when different (company_code, sn)', async () => {
        const events = [
          createMeasurementInput({ sn: 'watch-001', company_code: 'XPC' }),
          createMeasurementInput({ sn: 'watch-002', company_code: 'XPC' }),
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

      it('SP-SW-MC-004: should set category4S=smart-monitoring-device for every request', async () => {
        const event = createMeasurementInput({ sn: SHARED_WATCH_SN });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertSmartMonitoringCategory(payload[0].category4S as string);
      });

      it('SP-SW-MC-005: should encode deviceSn as SM.{sn} for every request', async () => {
        const event = createMeasurementInput({ sn: 'my-watch-123' });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertSmartMonitoringDeviceSn(
          payload[0].deviceSn as string,
          'my-watch-123',
        );
      });

      it('SP-SW-MC-006: should output pushAt in ISO 8601 with timezone', async () => {
        const event = createMeasurementInput({
          sn: SHARED_WATCH_SN,
          timestamp: new Date('2025-01-15T10:30:00Z'),
        });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertIso8601(payload[0].pushAt, 'pushAt');
      });

      it('SP-SW-MC-007: should set observedAt in ISO 8601 for each metric', async () => {
        const event = createMeasurementInput({
          sn: SHARED_WATCH_SN,
          heart_rate: 72,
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
    });

    describe('metricType Mapping (SP-SW-MC-010 to SP-SW-MC-017)', () => {
      it('SP-SW-MC-010: should map heart_rate to heartRate metric with correct payload', async () => {
        const event = createMeasurementInput({
          sn: SHARED_WATCH_SN,
          heart_rate: 88,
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
        const metric = measurements.find((m) => m.metricType === 'heartRate');
        expect(metric).toBeDefined();
        assertMetricTypeMapping(metric as Record<string, unknown>, {
          metricType: 'heartRate',
          dataType: 'number',
          unit: 'bpm, /min',
          value: 88,
        });
      });

      it('SP-SW-MC-011: should map temperature to bodyTemperature metric with correct payload', async () => {
        const event = createMeasurementInput({
          sn: SHARED_WATCH_SN,
          temperature: 36.8,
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
        const metric = measurements.find(
          (m) => m.metricType === 'bodyTemperature',
        );
        expect(metric).toBeDefined();
        assertMetricTypeMapping(metric as Record<string, unknown>, {
          metricType: 'bodyTemperature',
          dataType: 'number',
          unit: 'Cel (°C)',
          value: 36.8,
        });
      });

      it('SP-SW-MC-012: should map battery to battery metric with correct payload', async () => {
        const event = createMeasurementInput({
          sn: SHARED_WATCH_SN,
          battery: 45,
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
        const metric = measurements.find((m) => m.metricType === 'battery');
        expect(metric).toBeDefined();
        assertMetricTypeMapping(metric as Record<string, unknown>, {
          metricType: 'battery',
          dataType: 'number',
          unit: '%',
          value: 45,
        });
      });

      it('SP-SW-MC-013: should map latitude+longitude to location metric (object, {longitude, latitude})', async () => {
        const event = createMeasurementInput({
          sn: SHARED_WATCH_SN,
          latitude: 22.3193,
          longitude: 114.1694,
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
        const metric = measurements.find((m) => m.metricType === 'location');
        expect(metric).toBeDefined();
        expect(metric?.dataType).toBe('object');
        expect(metric?.value).toEqual({
          longitude: '114.1694',
          latitude: '22.3193',
        });
        assertIso8601(metric?.observedAt, 'observedAt');
      });

      it('SP-SW-MC-014: should map online_status to onlineStatus metric (boolean)', async () => {
        const event = createMeasurementInput({
          sn: SHARED_WATCH_SN,
          online_status: true,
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
        const metric = measurements.find(
          (m) => m.metricType === 'onlineStatus',
        );
        expect(metric).toBeDefined();
        assertMetricTypeMapping(metric as Record<string, unknown>, {
          metricType: 'onlineStatus',
          dataType: 'boolean',
          unit: '-',
          value: true,
        });
      });

      it('SP-SW-MC-015: should map systolic to additionalMeasurements.systolic', async () => {
        const event = createMeasurementInput({
          sn: SHARED_WATCH_SN,
          systolic: 120,
        });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const additional = (payload[0].additionalMeasurements ?? []) as Record<
          string,
          unknown
        >[];
        const metric = additional.find((m) => m.metricType === 'systolic');
        expect(metric).toBeDefined();
        assertMetricTypeMapping(metric as Record<string, unknown>, {
          metricType: 'systolic',
          dataType: 'number',
          unit: 'mm[Hg]',
          value: 120,
        });
      });

      it('SP-SW-MC-016: should map diastolic to additionalMeasurements.diastolic', async () => {
        const event = createMeasurementInput({
          sn: SHARED_WATCH_SN,
          diastolic: 80,
        });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const additional = (payload[0].additionalMeasurements ?? []) as Record<
          string,
          unknown
        >[];
        const metric = additional.find((m) => m.metricType === 'diastolic');
        expect(metric).toBeDefined();
        assertMetricTypeMapping(metric as Record<string, unknown>, {
          metricType: 'diastolic',
          dataType: 'number',
          unit: 'mm[Hg]',
          value: 80,
        });
      });

      it('SP-SW-MC-017: should include all mapped metrics when event has multiple fields', async () => {
        const event = createMeasurementInput({
          sn: SHARED_WATCH_SN,
          heart_rate: 72,
          temperature: 36.5,
          battery: 90,
          latitude: 22.3,
          longitude: 114.2,
          online_status: true,
          systolic: 118,
          diastolic: 76,
        });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const measurements = (payload[0].measurements ?? []) as Record<
          string,
          unknown
        >[];
        const additional = (payload[0].additionalMeasurements ?? []) as Record<
          string,
          unknown
        >[];
        const allTypes = [
          ...measurements.map((m) => m.metricType),
          ...additional.map((m) => m.metricType),
        ];
        expect(allTypes).toContain('heartRate');
        expect(allTypes).toContain('bodyTemperature');
        expect(allTypes).toContain('battery');
        expect(allTypes).toContain('location');
        expect(allTypes).toContain('onlineStatus');
        expect(allTypes).toContain('systolic');
        expect(allTypes).toContain('diastolic');
      });
    });

    describe('Edge Cases', () => {
      it('SP-SW-MC-030: should no-op and not call CMP when the input array is empty', async () => {
        const message = createMessage([]);

        await service.handleMeasurementCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-SW-MC-031: should throw when the input JSON is invalid (handler rethrows)', async () => {
        const message = createInvalidJsonMessage();

        await expect(
          service.handleMeasurementCreate(message),
        ).rejects.toThrow();
        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-SW-MC-032: should throw when sn is empty (encodeDeviceSn throws, handler rethrows)', async () => {
        const event = createMeasurementInput({ sn: '' });
        const message = createMessage([event]);

        await expect(service.handleMeasurementCreate(message)).rejects.toThrow(
          'category4S and deviceSn are required',
        );
        expect(realCallApi).not.toHaveBeenCalled();
      });
    });

    describe('Site Mapping', () => {
      it('should use siteId from mapping when company mapping exists', async () => {
        mockCompanyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue(
          {
            XPC: { siteId: 'MAPPED_SITE', cicSiteId: 2001 },
          },
        );
        const event = createMeasurementInput({
          sn: SHARED_WATCH_SN,
          company_code: 'XPC',
        });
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
        const event = createMeasurementInput({
          sn: SHARED_WATCH_SN,
          company_code: 'UNKNOWN_SITE',
        });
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
  });
});
