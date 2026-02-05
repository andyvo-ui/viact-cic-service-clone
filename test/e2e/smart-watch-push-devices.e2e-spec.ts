/**
 * Smart Watch Push Service - Device E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Device-001/002/003
 * Category: smart-monitoring-device
 *
 * Tests handleDeviceCreate, handleDeviceUpdate, handleDeviceDelete handlers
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
  createDeviceInput,
  createMessage,
  createInvalidJsonMessage,
  assertDevicePayloadStructure,
  assertSmartMonitoringDeviceSn,
  assertSmartMonitoringCategory,
  assertIso8601,
  DEFAULT_SITE_MAPPING,
  EMPTY_SITE_MAPPING,
} from './fixtures/smart-watch-push.fixtures';

let suiteToken: string;
let testRunId: string;
beforeAll(async () => {
  suiteToken = await getCmpAccessToken();
  testRunId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
});

function uniqueDeviceId(testCase: string): string {
  return `watch-${testCase}-${testRunId}`;
}

describe('Smart Watch Push Service - Devices (E2E)', () => {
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
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('handleDeviceCreate (Device-001)', () => {
    describe('CMP API Contract', () => {
      it('SP-SW-DC-000: should complete successfully when CMP returns 200 status (success response)', async () => {
        const device = createDeviceInput({
          id: uniqueDeviceId('DC000'),
          company_code: 'XPC',
        });
        const message = createMessage([device]);

        await expect(
          service.handleDeviceCreate(message),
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

      it('SP-SW-DC-001: should call CMP Device-001 (POST /api/v1/devices) when one valid device is received and site mapping exists', async () => {
        const device = createDeviceInput({
          id: uniqueDeviceId('DC001'),
          company_code: 'XPC',
        });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        expect(realCallApi).toHaveBeenCalledWith(
          '/api/v1/devices',
          'POST',
          expect.any(Array),
        );
        const payload = realCallApi.mock.calls[0][2] as unknown[];
        expect(payload).toHaveLength(1);
        assertDevicePayloadStructure(payload[0] as Record<string, unknown>);
      });

      it('SP-SW-DC-002: should fall back siteId=company_code and omit cicSiteId when no site mapping exists', async () => {
        mockCompanyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue(
          EMPTY_SITE_MAPPING,
        );
        const device = createDeviceInput({
          id: uniqueDeviceId('DC002'),
          company_code: 'UNKNOWN_SITE',
        });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload[0].siteId).toBe('UNKNOWN_SITE');
        expect(payload[0].cicSiteId).toBeUndefined();
      });

      it('SP-SW-DC-003: should send one CMP POST with an array body when multiple devices are received', async () => {
        const devices = [
          createDeviceInput({ id: uniqueDeviceId('DC003-1') }),
          createDeviceInput({ id: uniqueDeviceId('DC003-2') }),
          createDeviceInput({ id: uniqueDeviceId('DC003-3') }),
        ];
        const message = createMessage(devices);

        await service.handleDeviceCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as unknown[];
        expect(payload).toHaveLength(3);
      });

      it('SP-SW-DC-004: should set category4S=smart-monitoring-device for all created devices', async () => {
        const device = createDeviceInput({ id: uniqueDeviceId('DC004') });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertSmartMonitoringCategory(payload[0].category4S as string);
      });

      it('SP-SW-DC-005: should output pushAt in ISO 8601 with timezone', async () => {
        const device = createDeviceInput({
          id: uniqueDeviceId('DC005'),
          updated_at: new Date('2025-01-15T10:30:00Z'),
        });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertIso8601(payload[0].pushAt, 'pushAt');
      });

      it('SP-SW-DC-006: should encode deviceProperties.deviceSn as SM.{id}', async () => {
        const device = createDeviceInput({
          id: 'my-watch-id',
        });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        assertSmartMonitoringDeviceSn(dp.deviceSn as string, 'my-watch-id');
      });

      it('SP-SW-DC-007: should use deviceProperties.deviceName when name is provided', async () => {
        const device = createDeviceInput({
          id: uniqueDeviceId('DC007'),
          name: 'My Custom Watch',
        });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.deviceName).toBe('My Custom Watch');
      });

      it('SP-SW-DC-008: should include worker object (workerId, workerName, phone) per CIC', async () => {
        const device = createDeviceInput({
          id: uniqueDeviceId('DC008'),
          worker: {
            id: 'W1001',
            name: 'Tom',
            phone: '65460363',
          },
        });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const worker = payload[0].worker as Record<string, unknown>;
        expect(worker).toHaveProperty('workerId');
        expect(worker).toHaveProperty('workerName');
        expect(worker).toHaveProperty('phone');
      });

      it('SP-SW-DC-009: should include additionalProperties.remark when description is provided', async () => {
        const device = createDeviceInput({
          id: uniqueDeviceId('DC009'),
          description: 'Test remark',
        });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].additionalProperties as Record<string, unknown>;
        expect(ap).toHaveProperty('remark');
        expect(ap.remark).toBe('Test remark');
      });
    });

    describe('Edge Cases', () => {
      it('SP-SW-DC-010: should no-op and not call CMP when the input array is empty', async () => {
        const message = createMessage([]);

        await service.handleDeviceCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-SW-DC-011: should not call CMP when the input JSON is invalid (handler catches)', async () => {
        const message = createInvalidJsonMessage();

        await service.handleDeviceCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-SW-DC-012: should not call CMP when company_code is null (handler catches)', async () => {
        const device = createDeviceInput({ company_code: null });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-SW-DC-013: should still produce a CIC payload and call CMP when only id, company_code and updated_at are provided', async () => {
        const device = {
          id: uniqueDeviceId('DC013'),
          company_code: 'XPC',
          updated_at: new Date(),
        };
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertDevicePayloadStructure(payload[0]);
      });
    });
  });

  describe('handleDeviceUpdate (Device-002)', () => {
    it('SP-SW-DU-001: should call CMP Device-002 (PATCH /api/v1/devices/{deviceSn}) when one valid device update is received', async () => {
      const device = createDeviceInput({ id: uniqueDeviceId('DU001') });
      const message = createMessage([device]);

      await service.handleDeviceUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(1);
      expect(realCallApi).toHaveBeenCalledWith(
        `/api/v1/devices/SM.${device.id}`,
        'PATCH',
        expect.any(Object),
        undefined,
        'XPC',
      );
    });

    it('SP-SW-DU-002: should call CMP once per device when multiple device updates are received', async () => {
      const devices = [
        createDeviceInput({ id: uniqueDeviceId('DU002-1') }),
        createDeviceInput({ id: uniqueDeviceId('DU002-2') }),
      ];
      const message = createMessage(devices);

      await service.handleDeviceUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(2);
      expect(realCallApi).toHaveBeenNthCalledWith(
        1,
        `/api/v1/devices/SM.${devices[0].id}`,
        'PATCH',
        expect.any(Object),
        undefined,
        'XPC',
      );
      expect(realCallApi).toHaveBeenNthCalledWith(
        2,
        `/api/v1/devices/SM.${devices[1].id}`,
        'PATCH',
        expect.any(Object),
        undefined,
        'XPC',
      );
    });

    it('SP-SW-DU-003: should pass the resolved siteId into CMP callApi when updating devices', async () => {
      mockCompanyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        CUSTOM_SITE: { siteId: 'RESOLVED_SITE', cicSiteId: 2001 },
      });
      const device = createDeviceInput({
        id: uniqueDeviceId('DU003'),
        company_code: 'CUSTOM_SITE',
      });
      const message = createMessage([device]);

      await service.handleDeviceUpdate(message);

      expect(realCallApi).toHaveBeenCalledWith(
        `/api/v1/devices/SM.${device.id}`,
        'PATCH',
        expect.any(Object),
        undefined,
        'RESOLVED_SITE',
      );
    });

    it('SP-SW-DU-010: should no-op and not call CMP when the input array is empty', async () => {
      const message = createMessage([]);

      await service.handleDeviceUpdate(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });

    it('SP-SW-DU-011: should not call CMP when company_code is invalid (handler catches)', async () => {
      const device = createDeviceInput({ company_code: null });
      const message = createMessage([device]);

      await service.handleDeviceUpdate(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });
  });

  describe('handleDeviceDelete (Device-003)', () => {
    it('SP-SW-DD-001: should call CMP Device-003 (DELETE /api/v1/devices/{deviceSn}) when one device delete event is received', async () => {
      const device = createDeviceInput({ id: uniqueDeviceId('DD001') });
      const message = createMessage([device]);

      await service.handleDeviceDelete(message);

      expect(realCallApi).toHaveBeenCalledTimes(1);
      expect(realCallApi).toHaveBeenCalledWith(
        `/api/v1/devices/SM.${device.id}`,
        'DELETE',
        undefined,
        undefined,
        'XPC',
      );
    });

    it('SP-SW-DD-002: should call CMP once per device when multiple device deletions are received', async () => {
      const devices = [
        createDeviceInput({ id: uniqueDeviceId('DD002-1') }),
        createDeviceInput({ id: uniqueDeviceId('DD002-2') }),
      ];
      const message = createMessage(devices);

      await service.handleDeviceDelete(message);

      expect(realCallApi).toHaveBeenCalledTimes(2);
      expect(realCallApi).toHaveBeenNthCalledWith(
        1,
        `/api/v1/devices/SM.${devices[0].id}`,
        'DELETE',
        undefined,
        undefined,
        'XPC',
      );
      expect(realCallApi).toHaveBeenNthCalledWith(
        2,
        `/api/v1/devices/SM.${devices[1].id}`,
        'DELETE',
        undefined,
        undefined,
        'XPC',
      );
    });

    it('SP-SW-DD-003: should send minimal CIC delete (endpoint with deviceSn, siteId for token)', async () => {
      const device = createDeviceInput({ id: uniqueDeviceId('DD003') });
      const message = createMessage([device]);

      await service.handleDeviceDelete(message);

      expect(realCallApi).toHaveBeenCalledWith(
        `/api/v1/devices/SM.${device.id}`,
        'DELETE',
        undefined,
        undefined,
        'XPC',
      );
    });

    it('SP-SW-DD-010: should no-op and not call CMP when the input array is empty', async () => {
      const message = createMessage([]);

      await service.handleDeviceDelete(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });

    it('SP-SW-DD-011: should not call CMP when company_code is invalid (handler catches)', async () => {
      const device = createDeviceInput({ company_code: '' });
      const message = createMessage([device]);

      await service.handleDeviceDelete(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });
  });
});
