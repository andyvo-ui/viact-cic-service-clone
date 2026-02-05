/**
 * Gas Sensor (confined-space) Push Service - Alert E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Alert-001/002
 * Category: confined-space (Appendix E)
 *
 * Tests handleAlertCreate, handleAlertUpdate handlers with real CMP API.
 * Before scope creates device(s) on CMP so deviceSn exists; ClickHouse is mocked.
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
  createAlertInput,
  createMessage,
  createInvalidJsonMessage,
  ensureDevicesOnCmp,
  buildClickHouseEventRows,
  assertConfinedSpaceAlertPayload,
  assertCsDeviceSn,
  assertAlertMessageLocales,
  assertIso8601,
  assertValidAlertLevel,
  assertValidAlertStatus,
  ALERT_MESSAGE_TO_TYPE_CASES,
  DEFAULT_SITE_MAPPING,
} from './fixtures/gas-sensor-push.fixtures';
import type { GasMeterEvent } from '../../src/modules/gas-sensors/entities/gas-meter-event.interface';

let suiteToken: string;
let testRunId: string;
let GAS_SN_FOR_ALERTS: string;

beforeAll(async () => {
  suiteToken = await getCmpAccessToken();
  testRunId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  GAS_SN_FOR_ALERTS = `gas-alerts-${testRunId}`;
});

function uniqueAlertId(testCase: string): string {
  return `alert-${testCase}-${testRunId}`;
}

function uniqueEventId(testCase: string): string {
  return `event-${testCase}-${testRunId}`;
}

describe('Gas Sensor Push Service - Alerts (E2E)', () => {
  let service: GasSensorPushService;
  let realCallApi: jest.Mock;
  let mockCompanyService: { findAndMapCompanyCodeWithCicSiteId: jest.Mock };
  let mockClickHouseQuery: jest.Mock;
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
      [{ snOrDeviceId: GAS_SN_FOR_ALERTS, companyCode: 'XPC' }],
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

    mockClickHouseQuery = jest
      .fn()
      .mockImplementation(
        async (
          _query: string,
          params?: Record<string, unknown>,
        ): Promise<GasMeterEvent[]> => {
          if (!params) return [];
          const eventIds = Object.keys(params)
            .filter((k) => k.startsWith('id') && /^id\d+$/.test(k))
            .sort(
              (a, b) =>
                parseInt(a.replace('id', ''), 10) -
                parseInt(b.replace('id', ''), 10),
            )
            .map((k) => params[k] as string);
          if (eventIds.length === 0) return [];
          const snMap: Record<string, string> = {};
          eventIds.forEach((id) => {
            snMap[id] = GAS_SN_FOR_ALERTS;
          });
          return buildClickHouseEventRows(snMap, 'XPC');
        },
      );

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
          useValue: { query: mockClickHouseQuery },
        },
      ],
    }).compile();

    service = module.get<GasSensorPushService>(GasSensorPushService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('handleAlertCreate (Alert-001)', () => {
    describe('CMP API Contract', () => {
      it('SP-GS-AC-000: should complete successfully when CMP returns 200 status (success response)', async () => {
        const eventId = uniqueEventId('AC000');
        const alert = createAlertInput({
          id: uniqueAlertId('AC000'),
          event_id: eventId,
        });
        const message = createMessage([alert]);

        await expect(
          service.handleAlertCreate(message),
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

      it('SP-GS-AC-001: should call CMP Alert-001 (POST /api/v1/alerts) with an array body when one valid alert event is received', async () => {
        const eventId = uniqueEventId('AC001');
        const alert = createAlertInput({
          id: uniqueAlertId('AC001'),
          event_id: eventId,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        expect(realCallApi).toHaveBeenCalledWith(
          '/api/v1/alerts',
          'POST',
          expect.any(Array),
        );
        const payload = realCallApi.mock.calls[0][2] as unknown[];
        expect(payload).toHaveLength(1);
        assertConfinedSpaceAlertPayload(payload[0] as Record<string, unknown>);
      });

      it('SP-GS-AC-002: should call CMP once with an array body when multiple valid alert events are received', async () => {
        const eventId1 = uniqueEventId('AC002a');
        const eventId2 = uniqueEventId('AC002b');
        const alerts = [
          createAlertInput({
            id: uniqueAlertId('AC002a'),
            event_id: eventId1,
          }),
          createAlertInput({
            id: uniqueAlertId('AC002b'),
            event_id: eventId2,
          }),
        ];
        const message = createMessage(alerts);

        await service.handleAlertCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as unknown[];
        expect(payload).toHaveLength(2);
      });

      it('SP-GS-AC-003: should set category4S=confined-space and deviceSn=CS.{sn}', async () => {
        const eventId = uniqueEventId('AC003');
        const alert = createAlertInput({
          id: uniqueAlertId('AC003'),
          event_id: eventId,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload[0].category4S).toBe('confined-space');
        assertCsDeviceSn(payload[0].deviceSn as string, GAS_SN_FOR_ALERTS);
      });

      it('SP-GS-AC-004: should output pushAt and alertTime in ISO 8601', async () => {
        const eventId = uniqueEventId('AC004');
        const alert = createAlertInput({
          id: uniqueAlertId('AC004'),
          event_id: eventId,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertIso8601(payload[0].pushAt, 'pushAt');
        const ap = payload[0].alertProperties as Record<string, unknown>;
        assertIso8601(ap.alertTime, 'alertTime');
      });

      it('SP-GS-AC-005: should set alertLevel and alertStatus within allowed range', async () => {
        const eventId = uniqueEventId('AC005');
        const alert = createAlertInput({
          id: uniqueAlertId('AC005'),
          event_id: eventId,
          level: '1',
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        assertValidAlertLevel(ap.alertLevel as number);
        assertValidAlertStatus(ap.alertStatus as number);
      });

      it('SP-GS-AC-006: should include alertMessage locales (en-HK, zh-HK, zh-CN)', async () => {
        const eventId = uniqueEventId('AC006');
        const alert = createAlertInput({
          id: uniqueAlertId('AC006'),
          event_id: eventId,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        assertAlertMessageLocales(ap.alertMessage);
      });
    });

    describe('messages → alertType (CIC confined-space)', () => {
      it.each(ALERT_MESSAGE_TO_TYPE_CASES)(
        'SP-GS-AC-01x should map messages $messages to alertType $expected',
        async ({ messages, expected }) => {
          const eventId = uniqueEventId('msg');
          const messagesValue = (
            Array.isArray(messages) ? [...messages] : messages
          ) as string | string[];
          const alert = createAlertInput({
            id: uniqueAlertId('msg'),
            event_id: eventId,
            messages: messagesValue,
          });
          const message = createMessage([alert]);

          await service.handleAlertCreate(message);

          const payload = realCallApi.mock.calls[0][2] as Record<
            string,
            unknown
          >[];
          const ap = payload[0].alertProperties as Record<string, unknown>;
          expect(ap.alertType).toBe(expected);
        },
      );

      it('SP-GS-AC-017: should map null messages to alertType others', async () => {
        const eventId = uniqueEventId('null');
        const alert = createAlertInput({
          id: uniqueAlertId('null'),
          event_id: eventId,
          messages: null as unknown as string | string[],
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        expect(ap.alertType).toBe('others');
      });

      it('SP-GS-AC-018: should map undefined messages to alertType others', async () => {
        const eventId = uniqueEventId('undef');
        const alert = createAlertInput({
          id: uniqueAlertId('undef'),
          event_id: eventId,
          messages: undefined as unknown as string | string[],
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        expect(ap.alertType).toBe('others');
      });
    });

    describe('Edge Cases', () => {
      it('SP-GS-AC-030: should no-op and not call CMP when the input array is empty', async () => {
        const message = createMessage([]);

        await service.handleAlertCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-GS-AC-031: should not call CMP when the input JSON is invalid (handler throws)', async () => {
        const message = createInvalidJsonMessage();

        await expect(service.handleAlertCreate(message)).rejects.toThrow();
        expect(realCallApi).not.toHaveBeenCalled();
      });
    });
  });

  describe('handleAlertUpdate (Alert-002)', () => {
    it('SP-GS-AU-001: should call CMP Alert-002 (PATCH /api/v1/alerts/{alertId}) when one valid alert update event is received', async () => {
      const eventId = uniqueEventId('AU001');
      const alertId = uniqueAlertId('AU001');
      const alert = createAlertInput({
        id: alertId,
        event_id: eventId,
      });
      const message = createMessage([alert]);

      await service.handleAlertUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(1);
      expect(realCallApi).toHaveBeenCalledWith(
        `/api/v1/alerts/${alertId}`,
        'PATCH',
        expect.any(Object),
      );
    });

    it('SP-GS-AU-002: should call CMP once per alertId when multiple alert update events are received', async () => {
      const alerts = [
        createAlertInput({
          id: uniqueAlertId('AU002a'),
          event_id: uniqueEventId('AU002a'),
        }),
        createAlertInput({
          id: uniqueAlertId('AU002b'),
          event_id: uniqueEventId('AU002b'),
        }),
      ];
      const message = createMessage(alerts);

      await service.handleAlertUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(2);
    });

    it('SP-GS-AU-010: should no-op and not call CMP when the input array is empty', async () => {
      const message = createMessage([]);

      await service.handleAlertUpdate(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });
  });
});
