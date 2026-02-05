/**
 * AI Camera (ai-monitoring) Push Service - Alert E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Alert-001/002/003
 * Category: ai-monitoring (Appendix H)
 *
 * Tests handleAlertCreate (Alert-001 + optional Alert-003), handleAlertUpdate (Alert-002).
 * beforeAll creates devices on CMP so deviceSn (AM.{monitor_id}) exists when pushing alerts.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AiMonitoringPushService } from '../../src/modules/ai-camera/services/ai-camera-push.service';
import { AiCameraDeviceMapper } from '../../src/modules/ai-camera/mappers/ai-camera-device.mapper';
import { AiCameraAlertMapper } from '../../src/modules/ai-camera/mappers/ai-camera-alert.mapper';
import { McpService } from '../../src/modules/mcp/services/mcp.service';
import { CmpOAuthService } from '../../src/modules/mcp/services/cmp-oauth.service';
import { CompanyService } from '../../src/modules/company/services/company.service';
import { McpLogService } from '../../src/modules/mcp/services/mcp-log.service';
import {
  assertCmpSuccess,
  callCmpApi,
  getCmpAccessToken,
} from './helpers/cmp-auth.helper';
import {
  createDetectionInput,
  createPushMessage,
  createInvalidJsonPushMessage,
  ensureDevicesOnCmp,
  assertAiMonitoringAlertPayload,
  assertIso8601,
  assertValidAlertLevel,
  assertValidAlertStatus,
  assertAlert003MediaPayload,
  ENGINE_TO_ALERT_TYPE_CASES,
  DEFAULT_SITE_MAPPING,
} from './fixtures/ai-camera-push.fixtures';
import { CicDeviceCategory } from '../../src/modules/mcp/enums/device-category.enum';
import { CATEGORY_SHORT_CODE_MAP } from '../../src/modules/mcp/enums/device-category-short.enum';

let suiteToken: string;
let MONITOR_ID_ALERTS: string;
let testRunId: string;
beforeAll(async () => {
  suiteToken = await getCmpAccessToken();
  testRunId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  MONITOR_ID_ALERTS = `monitor-alerts-${testRunId}`;
});

function uniqueAlertId(testCase: string): string {
  return `alert-${testCase}-${testRunId}`;
}

describe('AI Camera Push Service - Alerts (E2E)', () => {
  let service: AiMonitoringPushService;
  let realCallApi: jest.Mock;
  let mockCompanyService: { findAndMapCompanyCodeWithCicSiteId: jest.Mock };
  let lastCmpResponse: { status: number; data: unknown } | null = null;
  let cmpResponses: { status: number; data: unknown }[] = [];

  const mockMessageQueueService = {
    subscribe: jest.fn(),
    publish: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn((key: string) => {
      if (key === 'rabbitmq.routingKey.aiCamera') {
        return {
          alert_created: 'ai_camera.alerts.created',
          alert_updated: 'ai_camera.alerts.updated',
          device_created: 'ai_camera.devices.created',
          device_updated: 'ai_camera.devices.updated',
          device_deleted: 'ai_camera.devices.deleted',
        };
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
      [{ monitorId: MONITOR_ID_ALERTS, companyCode: 'XPC' }],
      DEFAULT_SITE_MAPPING,
    );
  });

  beforeEach(async () => {
    lastCmpResponse = null;
    cmpResponses = [];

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
          cmpResponses.push(response);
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
        AiMonitoringPushService,
        AiCameraDeviceMapper,
        AiCameraAlertMapper,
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

    service = module.get<AiMonitoringPushService>(AiMonitoringPushService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('handleAlertCreate (Alert-001)', () => {
    describe('CMP API Contract', () => {
      it('SP-AM-AC-000: should complete successfully when CMP returns 200 status (success response)', async () => {
        const detection = createDetectionInput({
          id: uniqueAlertId('AC000'),
          monitor_id: MONITOR_ID_ALERTS,
          monitor: { company_code: 'XPC' },
        });
        const message = createPushMessage([detection]);

        await expect(
          service.handleAlertCreate(message),
        ).resolves.toBeUndefined();

        expect(realCallApi).toHaveBeenCalledTimes(1);
        expect(lastCmpResponse).not.toBeNull();
        assertCmpSuccess(lastCmpResponse!);
      });

      it('SP-AM-AC-001: should call CMP Alert-001 (POST /api/v1/alerts) with array body when one valid Detection is received', async () => {
        const detection = createDetectionInput({
          id: uniqueAlertId('AC001'),
          monitor_id: MONITOR_ID_ALERTS,
          monitor: { company_code: 'XPC' },
        });
        const message = createPushMessage([detection]);

        await service.handleAlertCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        expect(realCallApi).toHaveBeenCalledWith(
          '/api/v1/alerts',
          'POST',
          expect.any(Array),
        );
        const payload = realCallApi.mock.calls[0][2] as unknown[];
        expect(payload).toHaveLength(1);
        assertAiMonitoringAlertPayload(payload[0] as Record<string, unknown>);
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-AC-002: should call CMP once with array body when multiple valid Detections are received', async () => {
        const detections = [
          createDetectionInput({
            id: uniqueAlertId('AC002a'),
            monitor_id: MONITOR_ID_ALERTS,
            monitor: { company_code: 'XPC' },
          }),
          createDetectionInput({
            id: uniqueAlertId('AC002b'),
            monitor_id: MONITOR_ID_ALERTS,
            monitor: { company_code: 'XPC' },
          }),
        ];
        const message = createPushMessage(detections);

        await service.handleAlertCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as unknown[];
        expect(payload).toHaveLength(2);
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-AC-003: should set category4S and deviceSn (AM.{monitor_id})', async () => {
        const detection = createDetectionInput({
          id: uniqueAlertId('AC003'),
          monitor_id: MONITOR_ID_ALERTS,
          monitor: { company_code: 'XPC' },
          engine: 'restricted-area',
        });
        const message = createPushMessage([detection]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload[0].category4S).toBe(CicDeviceCategory.AI_MONITORING);
        expect((payload[0].deviceSn as string).startsWith('AM.')).toBe(true);
        expect(payload[0].deviceSn).toBe(
          `${CATEGORY_SHORT_CODE_MAP[CicDeviceCategory.AI_MONITORING]}.${MONITOR_ID_ALERTS}`,
        );
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-AC-004: should output pushAt and alertProperties.alertTime in ISO 8601', async () => {
        const detection = createDetectionInput({
          id: uniqueAlertId('AC004'),
          monitor_id: MONITOR_ID_ALERTS,
          monitor: { company_code: 'XPC' },
          timestamp: new Date('2025-01-15T10:00:00Z'),
          updated_at: new Date('2025-01-15T10:30:00Z'),
        });
        const message = createPushMessage([detection]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertIso8601(payload[0].pushAt, 'pushAt');
        const ap = payload[0].alertProperties as Record<string, unknown>;
        assertIso8601(ap.alertTime, 'alertTime');
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-AC-005: should set alertLevel=0 and alertStatus=0 (CIC default)', async () => {
        const detection = createDetectionInput({
          id: uniqueAlertId('AC005'),
          monitor_id: MONITOR_ID_ALERTS,
          monitor: { company_code: 'XPC' },
        });
        const message = createPushMessage([detection]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        assertValidAlertLevel(ap.alertLevel as number);
        assertValidAlertStatus(ap.alertStatus as number);
        expect(ap.alertLevel).toBe(0);
        expect(ap.alertStatus).toBe(0);
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-AC-006: should include alertMessage with en-HK, zh-HK, zh-CN', async () => {
        const detection = createDetectionInput({
          id: uniqueAlertId('AC006'),
          monitor_id: MONITOR_ID_ALERTS,
          monitor: { company_code: 'XPC' },
          engine: 'restricted-area',
        });
        const message = createPushMessage([detection]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        const msg = ap.alertMessage as Record<string, string>;
        expect(msg['en-HK']).toBeDefined();
        expect(msg['zh-HK']).toBeDefined();
        expect(msg['zh-CN']).toBeDefined();
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-AC-007: should map additionalProperties.imageUrl and licensePlate', async () => {
        const detection = createDetectionInput({
          id: uniqueAlertId('AC007'),
          monitor_id: MONITOR_ID_ALERTS,
          monitor: { company_code: 'XPC' },
          image_url: 'https://example.com/snapshot.jpg',
          license_plate: 'AB-1234',
        });
        const message = createPushMessage([detection]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const add = payload[0].additionalProperties as Record<string, unknown>;
        expect(add.imageUrl).toBe('https://example.com/snapshot.jpg');
        expect(add.licensePlate).toBe('AB-1234');
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-AC-008: should map alertProperties.alertId from Detection.id', async () => {
        const id = uniqueAlertId('AC008');
        const detection = createDetectionInput({
          id,
          monitor_id: MONITOR_ID_ALERTS,
          monitor: { company_code: 'XPC' },
        });
        const message = createPushMessage([detection]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        expect(ap.alertId).toBe(id);
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });
    });

    describe('Real-world input variety (handleAlertCreate)', () => {
      it('SP-AM-AC-050: should send one CMP POST with array of 10 alerts when 10 Detections are received', async () => {
        const detections = Array.from({ length: 10 }, (_, i) =>
          createDetectionInput({
            id: uniqueAlertId(`batch-${i}`),
            monitor_id: MONITOR_ID_ALERTS,
            monitor: { company_code: 'XPC' },
            engine: i % 2 === 0 ? 'restricted-area' : 'no-safety-helmet',
          }),
        );
        const message = createPushMessage(detections);

        await service.handleAlertCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        expect(realCallApi).toHaveBeenCalledWith(
          '/api/v1/alerts',
          'POST',
          expect.any(Array),
        );
        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload).toHaveLength(10);
        payload.forEach((alert) => assertAiMonitoringAlertPayload(alert));
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-AC-051: should handle minimal detection input (required fields only)', async () => {
        const detection = createDetectionInput({
          id: uniqueAlertId('minimal'),
          monitor_id: MONITOR_ID_ALERTS,
          monitor: { company_code: 'XPC' },
          engine: 'others',
          timestamp: new Date('2025-01-15T10:00:00Z'),
          image_url: '',
          license_plate: '',
        });
        const message = createPushMessage([detection]);

        await service.handleAlertCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertAiMonitoringAlertPayload(payload[0]);
        expect(
          (payload[0].alertProperties as Record<string, unknown>).alertType,
        ).toBe('others');
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-AC-052: should handle full detection input (image_url, license_plate, video_url)', async () => {
        const detection = createDetectionInput({
          id: uniqueAlertId('full'),
          monitor_id: MONITOR_ID_ALERTS,
          monitor: { company_code: 'XPC' },
          engine: 'restricted-area',
          image_url: 'https://storage.example.com/snapshots/alert-123.jpg',
          license_plate: 'AB-1234',
          video_url: 'https://storage.example.com/videos/alert-123.mp4',
          timestamp: new Date('2025-01-15T14:30:00Z'),
        });
        const message = createPushMessage([detection]);

        await service.handleAlertCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(2);
        const alertPayload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const add = alertPayload[0].additionalProperties as Record<
          string,
          unknown
        >;
        expect(add.imageUrl).toBe(
          'https://storage.example.com/snapshots/alert-123.jpg',
        );
        expect(add.licensePlate).toBe('AB-1234');
        const mediaPayload = realCallApi.mock.calls[1][2] as Record<
          string,
          unknown
        >[];
        expect(mediaPayload[0].videoUrl).toBe(
          'https://storage.example.com/videos/alert-123.mp4',
        );
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-AC-053: should handle mixed batch (some with video_url, some without)', async () => {
        const detections = [
          createDetectionInput({
            id: uniqueAlertId('mix-no-video'),
            monitor_id: MONITOR_ID_ALERTS,
            monitor: { company_code: 'XPC' },
            engine: 'smoking',
            video_url: undefined,
          }),
          createDetectionInput({
            id: uniqueAlertId('mix-with-video'),
            monitor_id: MONITOR_ID_ALERTS,
            monitor: { company_code: 'XPC' },
            engine: 'open-flame',
            video_url: 'https://example.com/flame.mp4',
          }),
        ];
        const message = createPushMessage(detections);

        await service.handleAlertCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(2);
        const alertPayload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(alertPayload).toHaveLength(2);
        const mediaPayload = realCallApi.mock.calls[1][2] as Record<
          string,
          unknown
        >[];
        expect(mediaPayload).toHaveLength(1);
        expect(mediaPayload[0].alertId).toBe(uniqueAlertId('mix-with-video'));
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-AC-054: should preserve special characters in license_plate and image_url', async () => {
        const detection = createDetectionInput({
          id: uniqueAlertId('special'),
          monitor_id: MONITOR_ID_ALERTS,
          monitor: { company_code: 'XPC' },
          image_url: 'https://example.com/圖片_alert.jpg',
          license_plate: '車牌-AB 123',
        });
        const message = createPushMessage([detection]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const add = payload[0].additionalProperties as Record<string, unknown>;
        expect(add.imageUrl).toBe('https://example.com/圖片_alert.jpg');
        expect(add.licensePlate).toBe('車牌-AB 123');
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-AC-055: should handle multiple different engine types in one batch', async () => {
        const engines = [
          'restricted-area',
          'no-driver',
          'smoking',
          'open-flame',
          'others',
        ] as const;
        const detections = engines.map((engine, i) =>
          createDetectionInput({
            id: uniqueAlertId(`multi-engine-${i}`),
            monitor_id: MONITOR_ID_ALERTS,
            monitor: { company_code: 'XPC' },
            engine,
          }),
        );
        const message = createPushMessage(detections);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload).toHaveLength(5);
        const expectedTypes = [
          'restricted-area',
          'no-driver',
          'smoking-behaviour',
          'open-flame',
          'others',
        ];
        payload.forEach((alert, i) => {
          expect(
            (alert.alertProperties as Record<string, unknown>).alertType,
          ).toBe(expectedTypes[i]);
        });
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });
    });

    describe('Engine → alertType (Appendix H)', () => {
      it.each(ENGINE_TO_ALERT_TYPE_CASES)(
        'SP-AM-AC: should map engine $engine to alertType=$expectedAlertType',
        async ({ engine, expectedAlertType }) => {
          const detection = createDetectionInput({
            id: uniqueAlertId(`engine-${engine}`),
            monitor_id: MONITOR_ID_ALERTS,
            monitor: { company_code: 'XPC' },
            engine,
          });
          const message = createPushMessage([detection]);

          await service.handleAlertCreate(message);

          const payload = realCallApi.mock.calls[0][2] as Record<
            string,
            unknown
          >[];
          const ap = payload[0].alertProperties as Record<string, unknown>;
          expect(ap.alertType).toBe(expectedAlertType);
          cmpResponses.forEach((r, i) =>
            assertCmpSuccess(r, `CMP call ${i + 1}`),
          );
        },
      );
    });

    describe('Alert-003 (video media)', () => {
      it('SP-AM-AC-030: when Detection has video_url, should call Alert-001 then POST /api/v1/alerts/medias', async () => {
        const detection = createDetectionInput({
          id: uniqueAlertId('AC030'),
          monitor_id: MONITOR_ID_ALERTS,
          monitor: { company_code: 'XPC' },
          video_url: 'https://example.com/video.mp4',
        });
        const message = createPushMessage([detection]);

        await service.handleAlertCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(2);
        expect(realCallApi).toHaveBeenNthCalledWith(
          1,
          '/api/v1/alerts',
          'POST',
          expect.any(Array),
        );
        expect(realCallApi).toHaveBeenNthCalledWith(
          2,
          '/api/v1/alerts/medias',
          'POST',
          expect.any(Array),
        );
        const mediaPayload = realCallApi.mock.calls[1][2] as unknown[];
        expect(mediaPayload).toHaveLength(1);
        assertAlert003MediaPayload(mediaPayload[0] as Record<string, unknown>);
        expect((mediaPayload[0] as Record<string, unknown>).videoUrl).toBe(
          'https://example.com/video.mp4',
        );
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-AC-031: when no Detection has video_url, should not call Alert-003', async () => {
        const detection = createDetectionInput({
          id: uniqueAlertId('AC031'),
          monitor_id: MONITOR_ID_ALERTS,
          monitor: { company_code: 'XPC' },
          video_url: undefined,
        });
        const message = createPushMessage([detection]);

        await service.handleAlertCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        expect(realCallApi).toHaveBeenCalledWith(
          '/api/v1/alerts',
          'POST',
          expect.any(Array),
        );
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-AC-032: when multiple Detections have video_url, should send one Alert-003 with array of all media', async () => {
        const detections = [
          createDetectionInput({
            id: uniqueAlertId('AC032a'),
            monitor_id: MONITOR_ID_ALERTS,
            monitor: { company_code: 'XPC' },
            video_url: 'https://example.com/v1.mp4',
          }),
          createDetectionInput({
            id: uniqueAlertId('AC032b'),
            monitor_id: MONITOR_ID_ALERTS,
            monitor: { company_code: 'XPC' },
            video_url: 'https://example.com/v2.mp4',
          }),
        ];
        const message = createPushMessage(detections);

        await service.handleAlertCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(2);
        const mediaPayload = realCallApi.mock.calls[1][2] as unknown[];
        expect(mediaPayload).toHaveLength(2);
        expect((mediaPayload[0] as Record<string, unknown>).videoUrl).toBe(
          'https://example.com/v1.mp4',
        );
        expect((mediaPayload[1] as Record<string, unknown>).videoUrl).toBe(
          'https://example.com/v2.mp4',
        );
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });
    });

    describe('Edge cases', () => {
      it('SP-AM-AC-040: should no-op when input array is empty', async () => {
        const message = createPushMessage([]);

        await service.handleAlertCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-AM-AC-041: should not call CMP when input JSON is invalid', async () => {
        const message = createInvalidJsonPushMessage();

        await service.handleAlertCreate(message);
        expect(realCallApi).not.toHaveBeenCalled();
      });
    });
  });

  describe('handleAlertUpdate (Alert-002)', () => {
    it('SP-AM-AU-001: should call CMP Alert-002 (PATCH /api/v1/alerts/{alertId}) when one valid Detection update is received', async () => {
      const id = uniqueAlertId('AU001');
      const detection = createDetectionInput({
        id,
        monitor_id: MONITOR_ID_ALERTS,
        monitor: { company_code: 'XPC' },
      });
      const message = createPushMessage([detection]);

      await service.handleAlertUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(1);
      expect(realCallApi).toHaveBeenCalledWith(
        `/api/v1/alerts/${id}`,
        'PATCH',
        expect.any(Object),
      );
      cmpResponses.forEach((r, i) => assertCmpSuccess(r, `CMP call ${i + 1}`));
    });

    it('SP-AM-AU-002: should call CMP once per alertId when multiple Detections are received', async () => {
      const detections = [
        createDetectionInput({
          id: uniqueAlertId('AU002a'),
          monitor_id: MONITOR_ID_ALERTS,
          monitor: { company_code: 'XPC' },
        }),
        createDetectionInput({
          id: uniqueAlertId('AU002b'),
          monitor_id: MONITOR_ID_ALERTS,
          monitor: { company_code: 'XPC' },
        }),
      ];
      const message = createPushMessage(detections);

      await service.handleAlertUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(2);
      cmpResponses.forEach((r, i) => assertCmpSuccess(r, `CMP call ${i + 1}`));
    });

    it('SP-AM-AU-003: should send CIC-compliant update payload (category4S, siteId, deviceSn, alertProperties)', async () => {
      const id = uniqueAlertId('AU003');
      const detection = createDetectionInput({
        id,
        monitor_id: MONITOR_ID_ALERTS,
        monitor: { company_code: 'XPC' },
      });
      const message = createPushMessage([detection]);

      await service.handleAlertUpdate(message);

      const payload = realCallApi.mock.calls[0][2] as Record<string, unknown>;
      expect(payload).toHaveProperty('category4S');
      expect(payload).toHaveProperty('siteId');
      expect(payload).toHaveProperty('deviceSn');
      expect(payload).toHaveProperty('alertProperties');
      expect((payload.alertProperties as Record<string, unknown>).alertId).toBe(
        id,
      );
      cmpResponses.forEach((r, i) => assertCmpSuccess(r, `CMP call ${i + 1}`));
    });

    it('SP-AM-AU-010: should no-op when input array is empty', async () => {
      const message = createPushMessage([]);

      await service.handleAlertUpdate(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });
  });
});
