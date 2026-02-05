/**
 * Gas Sensor (confined-space) Push Service - Measurement E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Measurement-001
 * Category: confined-space (Appendix D)
 *
 * Tests handleMeasurementCreate handler with real CMP API.
 * Before scope creates device(s) on CMP so deviceSn exists.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { GasSensorPushService } from '../../src/modules/gas-sensors/services/gas-sensor-push.service';
import { GasSensorDeviceMapper } from '../../src/modules/gas-sensors/mappers/gas-sensor-device.mapper';
import { GasSensorAlertMapper } from '../../src/modules/gas-sensors/mappers/gas-sensor-alert.mapper';
import { GasSensorMeasurementMapper } from '../../src/modules/gas-sensors/mappers/gas-sensor-measurement.mapper';
import { McpService } from '../../src/modules/mcp/services/mcp.service';
import { CmpOAuthService } from '../../src/modules/mcp/services/cmp-oauth.service';
import { CompanyService } from '../../src/modules/company/services/company.service';
import { McpLogService } from '../../src/modules/mcp/services/mcp-log.service';
import { ClickHouseService } from '../../src/modules/clickhouse/clickhouse.service';
import {
  callCmpApi,
  CicResponseCode,
  getCmpAccessToken,
} from './helpers/cmp-auth.helper';
import {
  createMeasurementInput,
  createMessage,
  createInvalidJsonMessage,
  ensureDevicesOnCmp,
  assertConfinedSpaceMeasurementPayload,
  assertCsDeviceSn,
  assertMetricStructure,
  assertIso8601,
  DEFAULT_SITE_MAPPING,
  EMPTY_SITE_MAPPING,
} from './fixtures/gas-sensor-push.fixtures';

describe('Gas Sensor Push Service - Measurements (E2E)', () => {
  let suiteToken: string;
  let GAS_SN_MEASUREMENTS: string;
  let GAS_SN_MEASUREMENTS_2: string;
  let service: GasSensorPushService;
  let realCallApi: jest.Mock;
  let mockCompanyService: { findAndMapCompanyCodeWithCicSiteId: jest.Mock };
  let lastCmpResponse: { status: number; data: unknown } | null = null;

  const mockMessageQueueService = {
    subscribe: jest.fn(),
    publish: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn((key: string) => {
      if (key === 'rabbitmq.routingKey.gasSensor') {
        return {
          deviceCreate: 'gas_sensor.devices.created',
          deviceUpdate: 'gas_sensor.devices.updated',
          deviceDelete: 'gas_sensor.devices.deleted',
          alertCreate: 'gas_sensor.alerts.created',
          alertUpdate: 'gas_sensor.alerts.updated',
          measurementCreate: 'gas_sensor.measurements.created',
        };
      }
      if (key === 'clickhouse.database') {
        return 'iot_raw_data';
      }
      return undefined;
    }),
  };

  const mockMcpLogService = {
    log: jest.fn().mockResolvedValue(undefined),
  };

  beforeAll(async () => {
    suiteToken = await getCmpAccessToken();
    const runId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    GAS_SN_MEASUREMENTS = `gas-measurements-${runId}`;
    GAS_SN_MEASUREMENTS_2 = `gas-measurements-2-${runId}`;
    const callCmpApiWithToken = (
      endpoint: string,
      method: string,
      data?: unknown,
    ) =>
      callCmpApi(
        endpoint,
        method as 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
        data,
        suiteToken,
      );
    await ensureDevicesOnCmp(
      callCmpApiWithToken,
      [
        { snOrDeviceId: GAS_SN_MEASUREMENTS, companyCode: 'XPC' },
        { snOrDeviceId: GAS_SN_MEASUREMENTS_2, companyCode: 'XPC' },
      ],
      DEFAULT_SITE_MAPPING,
    );
  });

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
        GasSensorPushService,
        GasSensorDeviceMapper,
        GasSensorAlertMapper,
        GasSensorMeasurementMapper,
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
        {
          provide: ClickHouseService,
          useValue: { query: jest.fn().mockResolvedValue([]) },
        },
      ],
    }).compile();

    service = module.get<GasSensorPushService>(GasSensorPushService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('handleMeasurementCreate (Measurement-001)', () => {
    describe('CMP API Contract', () => {
      it('SP-GS-MC-000: should complete successfully when CMP returns 200 status (success response)', async () => {
        const event = createMeasurementInput({
          sn: GAS_SN_MEASUREMENTS,
          company_code: 'XPC',
        });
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

      it('SP-GS-MC-001: should call CMP Measurement-001 (POST /api/v1/measurements) when one measurement event is received', async () => {
        const event = createMeasurementInput({
          sn: GAS_SN_MEASUREMENTS,
          company_code: 'XPC',
        });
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
        assertConfinedSpaceMeasurementPayload(
          payload[0] as Record<string, unknown>,
        );
      });

      it('SP-GS-MC-002: should group events into one measurement request when same (company_code, sn)', async () => {
        const events = [
          createMeasurementInput({
            sn: GAS_SN_MEASUREMENTS,
            company_code: 'XPC',
            date_last_seen_utc: new Date('2025-01-15T10:00:00Z'),
          }),
          createMeasurementInput({
            sn: GAS_SN_MEASUREMENTS,
            company_code: 'XPC',
            date_last_seen_utc: new Date('2025-01-15T10:30:00Z'),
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
        expect(payload[0].deviceSn).toBe(`CS.${GAS_SN_MEASUREMENTS}`);
      });

      it('SP-GS-MC-003: should split into multiple measurement requests when different (company_code, sn)', async () => {
        const events = [
          createMeasurementInput({
            sn: GAS_SN_MEASUREMENTS,
            company_code: 'XPC',
          }),
          createMeasurementInput({
            sn: GAS_SN_MEASUREMENTS_2,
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

      it('SP-GS-MC-004: should set category4S=confined-space and deviceSn=CS.{sn}', async () => {
        const event = createMeasurementInput({
          sn: GAS_SN_MEASUREMENTS,
          company_code: 'XPC',
        });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload[0].category4S).toBe('confined-space');
        assertCsDeviceSn(payload[0].deviceSn as string, GAS_SN_MEASUREMENTS);
      });

      it('SP-GS-MC-005: should output pushAt and metric observedAt in ISO 8601', async () => {
        const event = createMeasurementInput({
          sn: GAS_SN_MEASUREMENTS,
          company_code: 'XPC',
        });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertIso8601(payload[0].pushAt, 'pushAt');
        const measurements = payload[0].measurements as Record<
          string,
          unknown
        >[];
        if (measurements.length > 0) {
          assertIso8601(measurements[0].observedAt, 'observedAt');
        }
      });

      it('SP-GS-MC-010: should include additionalProperties.coordinateSystem', async () => {
        const event = createMeasurementInput({
          sn: GAS_SN_MEASUREMENTS,
          company_code: 'XPC',
        });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].additionalProperties as Record<string, unknown>;
        expect(ap).toHaveProperty('coordinateSystem');
        expect(ap.coordinateSystem).toBe('N/A');
      });
    });

    describe('Metrics (confined-space)', () => {
      it('SP-GS-MC-020: should include measurements array with metric structure', async () => {
        const event = createMeasurementInput({
          sn: GAS_SN_MEASUREMENTS,
          company_code: 'XPC',
          pm25_reading: 15,
          temperature_reading: 26,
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
        expect(measurements.length).toBeGreaterThan(0);
        assertMetricStructure(measurements[0], undefined);
      });

      it('SP-GS-MC-021: should map offline_reading 0 to onlineStatus true', async () => {
        const event = createMeasurementInput({
          sn: GAS_SN_MEASUREMENTS,
          company_code: 'XPC',
          offline_reading: 0,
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
        const onlineMetric = measurements.find(
          (m: Record<string, unknown>) => m.metricType === 'onlineStatus',
        );
        expect(onlineMetric).toBeDefined();
        expect(onlineMetric?.value).toBe(true);
      });
    });

    describe('Site mapping', () => {
      it('SP-GS-MC-030: should use siteId from company mapping when available', async () => {
        const event = createMeasurementInput({
          sn: GAS_SN_MEASUREMENTS,
          company_code: 'XPC',
        });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload[0].siteId).toBe('XPC');
      });

      it('SP-GS-MC-031: should fall back siteId to company_code when no mapping', async () => {
        mockCompanyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue(
          EMPTY_SITE_MAPPING,
        );
        const event = createMeasurementInput({
          sn: GAS_SN_MEASUREMENTS,
          company_code: 'NO_MAPPING',
        });
        const message = createMessage([event]);

        await service.handleMeasurementCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload[0].siteId).toBe('NO_MAPPING');
      });
    });

    describe('Edge Cases', () => {
      it('SP-GS-MC-040: should no-op and not call CMP when the input array is empty', async () => {
        const message = createMessage([]);

        await service.handleMeasurementCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-GS-MC-041: should throw when the input JSON is invalid (handler rethrows)', async () => {
        const message = createInvalidJsonMessage();

        await expect(
          service.handleMeasurementCreate(message),
        ).rejects.toThrow();
        expect(realCallApi).not.toHaveBeenCalled();
      });
    });
  });
});
