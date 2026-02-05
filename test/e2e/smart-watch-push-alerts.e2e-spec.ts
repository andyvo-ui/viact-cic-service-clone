/**
 * Smart Watch Push Service - Alert E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Alert-001/002
 * Category: smart-monitoring-device (Appendix H)
 *
 * Tests handleAlertCreate, handleAlertUpdate handlers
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
  createAlertInput,
  createDeviceInput,
  createMessage,
  createInvalidJsonMessage,
  assertAlertPayloadStructure,
  assertSmartMonitoringDeviceSn,
  assertSmartMonitoringCategory,
  assertAlertMessageLocales,
  assertIso8601,
  assertValidAlertLevel,
  assertValidAlertStatus,
  assertAlertNum,
  EVENT_TYPE_ALERT_CASES,
  DEFAULT_SITE_MAPPING,
  EMPTY_SITE_MAPPING,
} from './fixtures/smart-watch-push.fixtures';
import moment from 'moment-timezone';

let suiteToken: string;
let testRunId: string;
beforeAll(async () => {
  suiteToken = await getCmpAccessToken();
  testRunId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
});

function uniqueAlertId(testCase: string): string {
  return `alert-${testCase}-${testRunId}`;
}

/** Shared device sn created in beforeEach; use for alerts so CMP has the device. */
const SHARED_WATCH_SN = `watch-e2e-shared-${moment().format('YYYYMMDDHHmmssSSS')}`;

describe('Smart Watch Push Service - Alerts (E2E)', () => {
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

  describe('handleAlertCreate (Alert-001)', () => {
    describe('CMP API Contract', () => {
      it('SP-SW-AC-000: should complete successfully when CMP returns 200 status (success response)', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC000'),
          sn: SHARED_WATCH_SN,
        });
        await expect(
          service.handleAlertCreate(createMessage([alert])),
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

      it('SP-SW-AC-001: should call CMP Alert-001 (POST /api/v1/alerts) with an array body when one valid alert event is received', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC001'),
          sn: SHARED_WATCH_SN,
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
        assertAlertPayloadStructure(payload[0] as Record<string, unknown>);
      });

      it('SP-SW-AC-002: should call CMP once with an array body when multiple valid alert events are received', async () => {
        const alerts = [
          createAlertInput({
            id: uniqueAlertId('AC002-1'),
            sn: SHARED_WATCH_SN,
          }),
          createAlertInput({
            id: uniqueAlertId('AC002-2'),
            sn: SHARED_WATCH_SN,
          }),
        ];
        const message = createMessage(alerts);

        await service.handleAlertCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as unknown[];
        expect(payload).toHaveLength(2);
      });

      it('SP-SW-AC-003: should set category4S=smart-monitoring-device for all created alerts', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC003'),
          sn: SHARED_WATCH_SN,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertSmartMonitoringCategory(payload[0].category4S as string);
      });

      it('SP-SW-AC-004: should encode deviceSn as SM.{sn}', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC004'),
          sn: 'my-watch-sn',
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertSmartMonitoringDeviceSn(
          payload[0].deviceSn as string,
          'my-watch-sn',
        );
      });

      it('SP-SW-AC-005: should output pushAt and alertProperties.alertTime in ISO 8601', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC005'),
          sn: SHARED_WATCH_SN,
          trigger_time: '2025-01-15 10:30:00',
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

      it('SP-SW-AC-006: should set alertLevel within allowed range (0..2)', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC006'),
          sn: SHARED_WATCH_SN,
          alert_level: 1,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        assertValidAlertLevel(ap.alertLevel as number);
      });

      it('SP-SW-AC-007: should set alertStatus within allowed range (0..2)', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC007'),
          sn: SHARED_WATCH_SN,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        assertValidAlertStatus(ap.alertStatus as number);
      });

      it('SP-SW-AC-008: should include alertMessage locales en-HK, zh-HK, zh-CN', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC008'),
          sn: SHARED_WATCH_SN,
          event_types: ['high_temperature'],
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

      it('SP-SW-AC-009: when alertProperties.alertNum is present, it should be a number', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC009'),
          sn: SHARED_WATCH_SN,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        assertAlertNum(ap);
      });
    });

    describe('event_types → alertType Mapping (Appendix H)', () => {
      it.each(EVENT_TYPE_ALERT_CASES)(
        'should map event_types=$event_type to alertType=$expected',
        async ({ event_type, expected }) => {
          const alert = createAlertInput({
            id: uniqueAlertId(`type-${event_type}`),
            sn: SHARED_WATCH_SN,
            event_types: [event_type],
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
    });

    describe('additionalProperties', () => {
      it('SP-SW-AC-020: should include optional event fields in additionalProperties when provided', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC020'),
          sn: SHARED_WATCH_SN,
          latitude: 22.3193,
          longitude: 114.1694,
          battery: 25,
          heart_rate: 120,
          temperature: 39.5,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].additionalProperties as Record<string, unknown>;
        expect(ap.latitude).toBe(22.3193);
        expect(ap.longitude).toBe(114.1694);
        expect(ap.battery).toBe(25);
        expect(ap.heartRate).toBe(120);
        expect(ap.temperature).toBe(39.5);
      });
    });

    describe('Edge Cases', () => {
      it('SP-SW-AC-030: should no-op and not call CMP when the input array is empty', async () => {
        const message = createMessage([]);

        await service.handleAlertCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-SW-AC-031: should not call CMP when the input JSON is invalid (handler catches)', async () => {
        const message = createInvalidJsonMessage();

        await service.handleAlertCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-SW-AC-032: should not call CMP when sn is empty (mapper/encodeDeviceSn throws, handler catches)', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC032'),
          sn: '',
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });
    });
  });

  describe('handleAlertUpdate (Alert-002)', () => {
    it('SP-SW-AU-001: should call CMP Alert-002 (PATCH /api/v1/alerts/{alertId}) when one valid alert update event is received', async () => {
      const alertId = uniqueAlertId('AU001');
      const alert = createAlertInput({ id: alertId, sn: SHARED_WATCH_SN });
      const message = createMessage([alert]);

      await service.handleAlertUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(1);
      expect(realCallApi).toHaveBeenCalledWith(
        `/api/v1/alerts/${alertId}`,
        'PATCH',
        expect.any(Object),
      );
    });

    it('SP-SW-AU-002: should call CMP once per alertId when multiple alert update events are received', async () => {
      const alertId1 = uniqueAlertId('AU002-1');
      const alertId2 = uniqueAlertId('AU002-2');
      const alerts = [
        createAlertInput({ id: alertId1, sn: SHARED_WATCH_SN }),
        createAlertInput({ id: alertId2, sn: SHARED_WATCH_SN }),
      ];
      const message = createMessage(alerts);

      await service.handleAlertUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(2);
      expect(realCallApi).toHaveBeenNthCalledWith(
        1,
        `/api/v1/alerts/${alertId1}`,
        'PATCH',
        expect.any(Object),
      );
      expect(realCallApi).toHaveBeenNthCalledWith(
        2,
        `/api/v1/alerts/${alertId2}`,
        'PATCH',
        expect.any(Object),
      );
    });

    it('SP-SW-AU-003: should send CIC-compliant payload when updating an alert', async () => {
      const alert = createAlertInput({
        id: uniqueAlertId('AU003'),
        sn: SHARED_WATCH_SN,
        event_types: ['high_temperature'],
      });
      const message = createMessage([alert]);

      await service.handleAlertUpdate(message);

      const payload = realCallApi.mock.calls[0][2] as Record<string, unknown>;
      assertAlertPayloadStructure(payload);
    });

    it('SP-SW-AU-010: should no-op and not call CMP when the input array is empty', async () => {
      const message = createMessage([]);

      await service.handleAlertUpdate(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });

    it('SP-SW-AU-011: should skip CMP PATCH when alert id is missing or empty', async () => {
      const alert = createAlertInput({ id: '' });
      const message = createMessage([alert]);

      await service.handleAlertUpdate(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });
  });
});
