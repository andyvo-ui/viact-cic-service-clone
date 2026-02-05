/**
 * AI Camera (ai-monitoring) Push Service - Device E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Device-001/002/003
 * Category: ai-monitoring, tower-crane, mobile-plant-operation
 *
 * Tests handleDeviceCreate, handleDeviceUpdate, handleDeviceDelete handlers
 * with real CMP API calls to verify CIC payload contract and HTTP 200 response.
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
  createMonitorInput,
  createPushMessage,
  createInvalidJsonPushMessage,
  assertAiMonitoringDevicePayload,
  assertAmDeviceSn,
  assertIso8601,
  DEFAULT_SITE_MAPPING,
  EMPTY_SITE_MAPPING,
} from './fixtures/ai-camera-push.fixtures';
import { CicDeviceCategory } from '../../src/modules/mcp/enums/device-category.enum';
import { CATEGORY_SHORT_CODE_MAP } from '../../src/modules/mcp/enums/device-category-short.enum';

let suiteToken: string;
let testRunId: string;
beforeAll(async () => {
  suiteToken = await getCmpAccessToken();
  testRunId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
});

function uniqueMonitorId(testCase: string): string {
  return `monitor-${testCase}-${testRunId}`;
}

describe('AI Camera Push Service - Devices (E2E)', () => {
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

  describe('handleDeviceCreate (Device-001)', () => {
    describe('CMP API Contract', () => {
      it('SP-AM-DC-000: should complete successfully when CMP returns 200 status (success response)', async () => {
        const monitor = createMonitorInput({
          id: uniqueMonitorId('DC000'),
          company_code: 'XPC',
        });
        const message = createPushMessage([monitor]);

        await expect(
          service.handleDeviceCreate(message),
        ).resolves.toBeUndefined();

        expect(realCallApi).toHaveBeenCalledTimes(1);
        expect(lastCmpResponse).not.toBeNull();
        assertCmpSuccess(lastCmpResponse!);
      });

      it('SP-AM-DC-001: should call CMP Device-001 (POST /api/v1/devices) when one valid Monitor is received and site mapping exists', async () => {
        const id = uniqueMonitorId('DC001');
        const monitor = createMonitorInput({ id, company_code: 'XPC' });
        const message = createPushMessage([monitor]);

        await service.handleDeviceCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        expect(realCallApi).toHaveBeenCalledWith(
          '/api/v1/devices',
          'POST',
          expect.any(Array),
        );
        const payload = realCallApi.mock.calls[0][2] as unknown[];
        expect(payload).toHaveLength(1);
        assertAiMonitoringDevicePayload(payload[0] as Record<string, unknown>);
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-DC-002: should use siteId from company mapping when mapping exists; cicSiteId present', async () => {
        const monitor = createMonitorInput({
          id: uniqueMonitorId('DC002'),
          company_code: 'XPC',
        });
        const message = createPushMessage([monitor]);

        await service.handleDeviceCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload[0].siteId).toBe('XPC');
        expect(payload[0].cicSiteId).toBe(1001);
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-DC-003: should fall back siteId=company_code and omit cicSiteId (undefined) when no site mapping exists', async () => {
        mockCompanyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue(
          EMPTY_SITE_MAPPING,
        );
        const monitor = createMonitorInput({
          id: uniqueMonitorId('DC003'),
          company_code: 'UNKNOWN_SITE',
        });
        const message = createPushMessage([monitor]);

        await service.handleDeviceCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload[0].siteId).toBe('UNKNOWN_SITE');
        expect(payload[0].cicSiteId).toBeUndefined();
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-DC-004: should send one CMP POST with array body when multiple Monitors are received', async () => {
        const monitors = [
          createMonitorInput({ id: uniqueMonitorId('DC004a') }),
          createMonitorInput({ id: uniqueMonitorId('DC004b') }),
          createMonitorInput({ id: uniqueMonitorId('DC004c') }),
        ];
        const message = createPushMessage(monitors);

        await service.handleDeviceCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as unknown[];
        expect(payload).toHaveLength(3);
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-DC-005: should set category4S=ai-monitoring when engines is empty', async () => {
        const monitor = createMonitorInput({
          id: uniqueMonitorId('DC005'),
          engines: [],
        });
        const message = createPushMessage([monitor]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload[0].category4S).toBe(CicDeviceCategory.AI_MONITORING);
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-DC-006: should set category4S=tower-crane when engines includes danger-zone-tower-crane', async () => {
        const monitor = createMonitorInput({
          id: uniqueMonitorId('DC006'),
          engines: ['danger-zone-tower-crane'],
        });
        const message = createPushMessage([monitor]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload[0].category4S).toBe(CicDeviceCategory.TOWER_CRANE);
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-DC-007: should set category4S=mobile-plant-operation when engines includes mobile-plant-intrusion', async () => {
        const monitor = createMonitorInput({
          id: uniqueMonitorId('DC007'),
          engines: ['mobile-plant-intrusion'],
        });
        const message = createPushMessage([monitor]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload[0].category4S).toBe(
          CicDeviceCategory.MOBILE_PLANT_OPERATION,
        );
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-DC-008: should encode deviceSn as AM.{id} when category4S=ai-monitoring', async () => {
        const id = uniqueMonitorId('DC008');
        const monitor = createMonitorInput({ id, engines: [] });
        const message = createPushMessage([monitor]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        assertAmDeviceSn(
          dp.deviceSn as string,
          id,
          CATEGORY_SHORT_CODE_MAP[CicDeviceCategory.AI_MONITORING] as 'AM',
        );
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-DC-009: should encode deviceSn as TC.{id} when category4S=tower-crane', async () => {
        const id = uniqueMonitorId('DC009');
        const monitor = createMonitorInput({
          id,
          engines: ['danger-zone-tower-crane'],
        });
        const message = createPushMessage([monitor]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect((dp.deviceSn as string).startsWith('TC.')).toBe(true);
        expect(dp.deviceSn).toBe(
          `${CATEGORY_SHORT_CODE_MAP[CicDeviceCategory.TOWER_CRANE]}.${id}`,
        );
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-DC-010: should encode deviceSn as MP.{id} when category4S=mobile-plant-operation', async () => {
        const id = uniqueMonitorId('DC010');
        const monitor = createMonitorInput({
          id,
          engines: ['mobile-plant-intrusion'],
        });
        const message = createPushMessage([monitor]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect((dp.deviceSn as string).startsWith('MP.')).toBe(true);
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-DC-011: should output pushAt in ISO 8601 with timezone', async () => {
        const monitor = createMonitorInput({
          id: uniqueMonitorId('DC011'),
          updated_at: new Date('2025-01-15T10:30:00Z'),
        });
        const message = createPushMessage([monitor]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertIso8601(payload[0].pushAt, 'pushAt');
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-DC-012: should map deviceProperties.deviceSn, deviceName, connectionUri, location from Monitor', async () => {
        const monitor = createMonitorInput({
          id: uniqueMonitorId('DC012'),
          name: 'My AI Camera',
          connection_uri: 'rtsp://host/stream1',
          location: 'Building B',
        });
        const message = createPushMessage([monitor]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.deviceName).toBe('My AI Camera');
        expect(dp.connectionUri).toBe('rtsp://host/stream1');
        expect(dp.location).toBe('Building B');
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });
    });

    describe('Real-world input variety (handleDeviceCreate)', () => {
      it('SP-AM-DC-050: should send one CMP POST with array of 10 devices when 10 Monitors are received', async () => {
        const monitors = Array.from({ length: 10 }, (_, i) =>
          createMonitorInput({
            id: uniqueMonitorId(`batch-${i}`),
            name: `Camera ${i + 1}`,
            company_code: 'XPC',
          }),
        );
        const message = createPushMessage(monitors);

        await service.handleDeviceCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        expect(realCallApi).toHaveBeenCalledWith(
          '/api/v1/devices',
          'POST',
          expect.any(Array),
        );
        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload).toHaveLength(10);
        payload.forEach((device, i) => {
          assertAiMonitoringDevicePayload(device);
          const dp = device.deviceProperties as Record<string, unknown>;
          expect(dp.deviceName).toBe(`Camera ${i + 1}`);
        });
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-DC-051: should handle minimal device input (only required fields)', async () => {
        const monitor = createMonitorInput({
          id: uniqueMonitorId('minimal'),
          company_code: 'XPC',
          name: 'M',
          sn: 's',
          connection_uri: 'rtsp://x',
          location: 'L',
          engines: [],
          description: '',
          updated_at: new Date(),
        });
        const message = createPushMessage([monitor]);

        await service.handleDeviceCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertAiMonitoringDevicePayload(payload[0]);
        expect(payload[0].category4S).toBe(CicDeviceCategory.AI_MONITORING);
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-DC-052: should handle full device input (all fields populated)', async () => {
        const monitor = createMonitorInput({
          id: uniqueMonitorId('full'),
          company_code: 'XPC',
          name: 'Gate A - AI Camera Full',
          sn: 'sn-gate-a-001',
          connection_uri: 'rtsp://192.168.1.100:554/stream1',
          location: 'Building 1, Gate A, Floor 2',
          engines: ['restricted-area', 'no-safety-helmet'],
          description: 'Main entrance surveillance',
          created_at: new Date('2025-01-01T00:00:00Z'),
          updated_at: new Date('2025-01-15T12:00:00Z'),
        });
        const message = createPushMessage([monitor]);

        await service.handleDeviceCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.deviceName).toBe('Gate A - AI Camera Full');
        expect(dp.connectionUri).toBe('rtsp://192.168.1.100:554/stream1');
        expect(dp.location).toBe('Building 1, Gate A, Floor 2');
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-DC-053: should preserve special characters in name and location', async () => {
        const monitor = createMonitorInput({
          id: uniqueMonitorId('special'),
          name: 'Camera 名稱 / Name (測試)',
          location: '地點: 1F-A區, "Zone"',
          connection_uri: 'rtsp://host/path?key=value',
        });
        const message = createPushMessage([monitor]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.deviceName).toBe('Camera 名稱 / Name (測試)');
        expect(dp.location).toBe('地點: 1F-A區, "Zone"');
        expect(dp.connectionUri).toBe('rtsp://host/path?key=value');
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });

      it('SP-AM-DC-054: should handle mixed engines in batch (ai-monitoring and tower-crane)', async () => {
        const monitors = [
          createMonitorInput({
            id: uniqueMonitorId('mix-am'),
            engines: [],
            name: 'AI only',
          }),
          createMonitorInput({
            id: uniqueMonitorId('mix-tc'),
            engines: ['danger-zone-tower-crane'],
            name: 'Tower crane',
          }),
        ];
        const message = createPushMessage(monitors);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload).toHaveLength(2);
        expect(payload[0].category4S).toBe(CicDeviceCategory.AI_MONITORING);
        expect(payload[1].category4S).toBe(CicDeviceCategory.TOWER_CRANE);
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });
    });

    describe('Edge Cases', () => {
      it('SP-AM-DC-020: should no-op and not call CMP when input array is empty', async () => {
        const message = createPushMessage([]);

        await service.handleDeviceCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-AM-DC-021: should not call CMP when input JSON is invalid (handler catches)', async () => {
        const message = createInvalidJsonPushMessage();

        await service.handleDeviceCreate(message);
        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-AM-DC-022: should not call CMP when company_code is null (validation error)', async () => {
        const monitor = createMonitorInput({
          id: uniqueMonitorId('DC022'),
          company_code: null as unknown as string,
        });
        const message = createPushMessage([monitor]);

        await service.handleDeviceCreate(message);
        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-AM-DC-023: should not call CMP when company_code is empty string', async () => {
        const monitor = createMonitorInput({
          id: uniqueMonitorId('DC023'),
          company_code: '',
        });
        const message = createPushMessage([monitor]);

        await service.handleDeviceCreate(message);
        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-AM-DC-024: should produce valid CIC payload when minimal required Monitor fields provided', async () => {
        const id = uniqueMonitorId('DC024');
        const monitor = createMonitorInput({
          id,
          company_code: 'XPC',
          name: 'Minimal',
          sn: 'sn-min',
          connection_uri: 'rtsp://x',
          location: 'L',
          engines: [],
          description: 'd',
          updated_at: new Date(),
        });
        const message = createPushMessage([monitor]);

        await service.handleDeviceCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertAiMonitoringDevicePayload(payload[0]);
        cmpResponses.forEach((r, i) =>
          assertCmpSuccess(r, `CMP call ${i + 1}`),
        );
      });
    });
  });

  describe('handleDeviceUpdate (Device-002)', () => {
    it('SP-AM-DU-001: should call CMP Device-002 (PATCH /api/v1/devices/{deviceSn}) when one valid Monitor update is received', async () => {
      const id = uniqueMonitorId('DU001');
      const monitor = createMonitorInput({ id });
      await service.handleDeviceCreate(createPushMessage([monitor]));
      realCallApi.mockClear();
      lastCmpResponse = null;

      const updated = createMonitorInput({
        id,
        name: 'Updated Name',
      });
      await service.handleDeviceUpdate(createPushMessage([updated]));

      expect(realCallApi).toHaveBeenCalledTimes(1);
      const expectedDeviceSn = `${CATEGORY_SHORT_CODE_MAP[CicDeviceCategory.AI_MONITORING]}.${id}`;
      expect(realCallApi).toHaveBeenCalledWith(
        `/api/v1/devices/${expectedDeviceSn}`,
        'PATCH',
        expect.any(Object),
        undefined,
        'XPC',
      );
      cmpResponses.forEach((r, i) => assertCmpSuccess(r, `CMP call ${i + 1}`));
    });

    it('SP-AM-DU-002: should call CMP once per device when multiple Monitors are received', async () => {
      const m1 = createMonitorInput({ id: uniqueMonitorId('DU002a') });
      const m2 = createMonitorInput({ id: uniqueMonitorId('DU002b') });
      await service.handleDeviceCreate(createPushMessage([m1, m2]));
      realCallApi.mockClear();

      await service.handleDeviceUpdate(createPushMessage([m1, m2]));

      expect(realCallApi).toHaveBeenCalledTimes(2);
      cmpResponses.forEach((r, i) => assertCmpSuccess(r, `CMP call ${i + 1}`));
    });

    it('SP-AM-DU-003: should pass correct deviceSn in URL (AM.{id})', async () => {
      const id = uniqueMonitorId('DU003');
      const monitor = createMonitorInput({ id });
      await service.handleDeviceCreate(createPushMessage([monitor]));
      realCallApi.mockClear();

      await service.handleDeviceUpdate(createPushMessage([monitor]));

      expect(realCallApi).toHaveBeenCalledWith(
        `/api/v1/devices/AM.${id}`,
        'PATCH',
        expect.any(Object),
        undefined,
        'XPC',
      );
      cmpResponses.forEach((r, i) => assertCmpSuccess(r, `CMP call ${i + 1}`));
    });

    it('SP-AM-DU-004: should send CIC-compliant update payload (category4S, siteId, pushAt, deviceProperties)', async () => {
      const id = uniqueMonitorId('DU004');
      const monitor = createMonitorInput({ id });
      await service.handleDeviceCreate(createPushMessage([monitor]));
      realCallApi.mockClear();

      await service.handleDeviceUpdate(createPushMessage([monitor]));

      const payload = realCallApi.mock.calls[0][2] as Record<string, unknown>;
      expect(payload).toHaveProperty('category4S');
      expect(payload).toHaveProperty('siteId');
      expect(payload).toHaveProperty('deviceProperties');
      expect(
        (payload.deviceProperties as Record<string, unknown>).deviceSn,
      ).toBe(`AM.${id}`);
      cmpResponses.forEach((r, i) => assertCmpSuccess(r, `CMP call ${i + 1}`));
    });

    it('SP-AM-DU-010: should no-op when input array is empty', async () => {
      const message = createPushMessage([]);

      await service.handleDeviceUpdate(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });

    it('SP-AM-DU-011: should not call CMP when company_code is invalid', async () => {
      const monitor = createMonitorInput({
        id: uniqueMonitorId('DU011'),
        company_code: null as unknown as string,
      });
      const message = createPushMessage([monitor]);

      await service.handleDeviceUpdate(message);
      expect(realCallApi).not.toHaveBeenCalled();
    });
  });

  describe('handleDeviceDelete (Device-003)', () => {
    it('SP-AM-DD-001: should call CMP Device-003 (DELETE /api/v1/devices/{deviceSn}) when one Monitor delete is received', async () => {
      const id = uniqueMonitorId('DD001');
      const monitor = createMonitorInput({ id });
      await service.handleDeviceCreate(createPushMessage([monitor]));
      realCallApi.mockClear();
      lastCmpResponse = null;

      await service.handleDeviceDelete(createPushMessage([monitor]));

      expect(realCallApi).toHaveBeenCalledTimes(1);
      expect(realCallApi).toHaveBeenCalledWith(
        `/api/v1/devices/AM.${id}`,
        'DELETE',
        undefined,
        undefined,
        'XPC',
      );
      cmpResponses.forEach((r, i) => assertCmpSuccess(r, `CMP call ${i + 1}`));
    });

    it('SP-AM-DD-002: should call CMP once per device when multiple Monitors are received', async () => {
      const m1 = createMonitorInput({ id: uniqueMonitorId('DD002a') });
      const m2 = createMonitorInput({ id: uniqueMonitorId('DD002b') });
      await service.handleDeviceCreate(createPushMessage([m1, m2]));
      realCallApi.mockClear();

      await service.handleDeviceDelete(createPushMessage([m1, m2]));

      expect(realCallApi).toHaveBeenCalledTimes(2);
      cmpResponses.forEach((r, i) => assertCmpSuccess(r, `CMP call ${i + 1}`));
    });

    it('SP-AM-DD-003: should send minimal CIC delete (deviceSn in URL)', async () => {
      const id = uniqueMonitorId('DD003');
      const monitor = createMonitorInput({ id });
      await service.handleDeviceCreate(createPushMessage([monitor]));
      realCallApi.mockClear();

      await service.handleDeviceDelete(createPushMessage([monitor]));

      expect(realCallApi).toHaveBeenCalledWith(
        `/api/v1/devices/AM.${id}`,
        'DELETE',
        undefined,
        undefined,
        'XPC',
      );
      cmpResponses.forEach((r, i) => assertCmpSuccess(r, `CMP call ${i + 1}`));
    });

    it('SP-AM-DD-010: should no-op when input array is empty', async () => {
      const message = createPushMessage([]);

      await service.handleDeviceDelete(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });

    it('SP-AM-DD-011: should not call CMP when company_code is invalid', async () => {
      const monitor = createMonitorInput({
        id: uniqueMonitorId('DD011'),
        company_code: null as unknown as string,
      });
      const message = createPushMessage([monitor]);

      await service.handleDeviceDelete(message);
      expect(realCallApi).not.toHaveBeenCalled();
    });
  });
});
