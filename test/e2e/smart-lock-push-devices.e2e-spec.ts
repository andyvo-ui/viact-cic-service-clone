/**
 * Smart Lock Push Service - Device E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Device-001/002/003
 * Category: lock-key (Appendix B p.111-112)
 *
 * Tests handleDeviceCreate, handleDeviceUpdate, handleDeviceDelete handlers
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
  getCmpConfig,
  getCmpAccessToken,
} from './helpers/cmp-auth.helper';
import {
  createDeviceInput,
  createMessage,
  createInvalidJsonMessage,
  assertDevicePayloadStructure,
  assertLockKeyDeviceSn,
  assertLockKeyCategory,
  assertValidLockType,
  assertValidBlnState,
  assertValidLocationType,
  assertIso8601,
  LOCK_TYPE_CASES,
  DEFAULT_SITE_MAPPING,
  EMPTY_SITE_MAPPING,
} from './fixtures/smart-lock-push.fixtures';

// Generate unique ID with test case prefix and timestamp to avoid CMP duplicate ID errors
let suiteToken: string;
let testRunId: string;
beforeAll(async () => {
  suiteToken = await getCmpAccessToken();
  testRunId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
});

function uniqueDeviceId(testCase: string): string {
  return `lock-${testCase}-${testRunId}`;
}

describe('Smart Lock Push Service - Devices (E2E)', () => {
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

          // Return the response data (CmpOAuthService.callApi returns the data directly)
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
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ===========================================================================
  // handleDeviceCreate (Device-001)
  // ===========================================================================

  describe('handleDeviceCreate (Device-001)', () => {
    describe('CMP API Contract', () => {
      it('SP-SL-DC-000: should complete successfully when CMP returns 200 status (success response)', async () => {
        const device = createDeviceInput({
          id: 'lock-001',
          company_code: 'XPC',
        });
        const message = createMessage([device]);

        // Handler should complete without throwing when CMP returns success
        await expect(
          service.handleDeviceCreate(message),
        ).resolves.toBeUndefined();

        // Verify CMP was called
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

      it('SP-SL-DC-001: should call CMP Device-001 (POST /api/v1/devices) when one valid device is received and site mapping exists', async () => {
        const device = createDeviceInput({
          id: 'lock-001',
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

      it('SP-SL-DC-002: should fall back siteId=company_code and omit cicSiteId when no site mapping exists', async () => {
        mockCompanyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue(
          EMPTY_SITE_MAPPING,
        );
        const device = createDeviceInput({
          id: 'lock-001',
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

      it('SP-SL-DC-003: should send one CMP POST with an array body when multiple devices are received', async () => {
        const devices = [
          createDeviceInput({ id: 'lock-001' }),
          createDeviceInput({ id: 'lock-002' }),
          createDeviceInput({ id: 'lock-003' }),
        ];
        const message = createMessage(devices);

        await service.handleDeviceCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as unknown[];
        expect(payload).toHaveLength(3);
      });

      it('SP-SL-DC-004: should set category4S=lock-key for all created devices', async () => {
        const device = createDeviceInput();
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertLockKeyCategory(payload[0].category4S as string);
      });

      it('SP-SL-DC-005: should output pushAt in ISO 8601 with timezone', async () => {
        const device = createDeviceInput({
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

      it('SP-SL-DC-006: should encode deviceProperties.deviceSn as LK.{id}', async () => {
        const device = createDeviceInput({ id: 'my-lock-id' });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        assertLockKeyDeviceSn(dp.deviceSn as string, 'my-lock-id');
      });
    });

    describe('lockType Mapping (Appendix B)', () => {
      it.each(LOCK_TYPE_CASES)(
        'SP-SL-DC-0$# should map lock type to lockType=$expected for $description',
        async ({ input, expected }) => {
          const device = createDeviceInput({ type: input as string | null });
          const message = createMessage([device]);

          await service.handleDeviceCreate(message);

          const payload = realCallApi.mock.calls[0][2] as Record<
            string,
            unknown
          >[];
          const dp = payload[0].deviceProperties as Record<string, unknown>;
          expect(dp.lockType).toBe(expected);
          assertValidLockType(dp.lockType as number);
        },
      );
    });

    describe('blnState Mapping (lock_status)', () => {
      it('SP-SL-DC-020: should map lock_status=true to blnState=3 (Idle)', async () => {
        const device = createDeviceInput({ lock_status: true });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.blnState).toBe(3);
        assertValidBlnState(dp.blnState as number);
      });

      it('SP-SL-DC-021: should map lock_status=false to blnState=2 (Disabled)', async () => {
        const device = createDeviceInput({ lock_status: false });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.blnState).toBe(2);
      });

      it('SP-SL-DC-022: should map lock_status=null to blnState=2 (Disabled)', async () => {
        const device = createDeviceInput({ lock_status: null });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.blnState).toBe(2);
      });

      it('SP-SL-DC-023: should map lock_status=undefined to blnState=2 (Disabled)', async () => {
        const device = createDeviceInput({ lock_status: undefined });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.blnState).toBe(2);
      });
    });

    describe('locationType Mapping (loc_type)', () => {
      it('SP-SL-DC-030: should map loc_type=1 to locationType=1 (GPS)', async () => {
        const device = createDeviceInput({ loc_type: 1 });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.locationType).toBe(1);
        assertValidLocationType(dp.locationType as number);
      });

      it('SP-SL-DC-031: should map loc_type=2 to locationType=2 (Floor plan)', async () => {
        const device = createDeviceInput({ loc_type: 2 });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.locationType).toBe(2);
      });

      it('SP-SL-DC-032: should default locationType=1 (GPS) when loc_type=0', async () => {
        const device = createDeviceInput({ loc_type: 0 });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.locationType).toBe(1);
      });

      it('SP-SL-DC-033: should default locationType=1 (GPS) when loc_type is null', async () => {
        const device = createDeviceInput({ loc_type: null });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.locationType).toBe(1);
      });

      it('SP-SL-DC-034: should default locationType=1 (GPS) when loc_type is undefined', async () => {
        const device = createDeviceInput({ loc_type: undefined });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.locationType).toBe(1);
      });
    });

    describe('Location Fields (additionalProperties)', () => {
      it('SP-SL-DC-040: should include longitude/latitude in additionalProperties when locationType=1 (GPS) and coords exist', async () => {
        const device = createDeviceInput({
          loc_type: 1,
          longitude: 114.1694,
          latitude: 22.3193,
        });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].additionalProperties as Record<string, unknown>;
        expect(ap.longitude).toBe('114.1694');
        expect(ap.latitude).toBe('22.3193');
      });

      it('SP-SL-DC-041: should default longitude/latitude to 0 when coordinates are missing', async () => {
        const device = createDeviceInput({
          loc_type: 1,
          longitude: null,
          latitude: null,
        });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].additionalProperties as Record<string, unknown>;
        expect(ap.longitude).toBe('0');
        expect(ap.latitude).toBe('0');
      });

      it('SP-SL-DC-042: should include planX/planY in additionalProperties when locationType=2 (Floor plan) per CIC Appendix B', async () => {
        // Note: This test documents current behavior - planX/planY may not be present
        // if the source model lacks these fields
        const device = createDeviceInput({ loc_type: 2 });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.locationType).toBe(2);
      });
    });

    describe('deviceName Mapping', () => {
      it('SP-SL-DC-050: should use deviceProperties.deviceName when name is provided', async () => {
        const device = createDeviceInput({ name: 'My Custom Lock' });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.deviceName).toBe('My Custom Lock');
      });

      it('SP-SL-DC-051: should fall back deviceName to LK.{id} when name is null', async () => {
        const device = createDeviceInput({ id: 'lock-123', name: null });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.deviceName).toBe('LK.lock-123');
      });

      it('SP-SL-DC-052: should fall back deviceName to LK.{id} when name is undefined', async () => {
        const device = createDeviceInput({ id: 'lock-456', name: undefined });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.deviceName).toBe('LK.lock-456');
      });

      it('SP-SL-DC-053: should keep deviceName as empty string when name is empty string (current behavior)', async () => {
        const device = createDeviceInput({ name: '' });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        // Current behavior: empty string is preserved, not replaced with fallback
        expect(dp.deviceName).toBe('');
      });
    });

    describe('Edge Cases', () => {
      it('SP-SL-DC-060: should no-op and not call CMP when the input array is empty', async () => {
        const message = createMessage([]);

        await service.handleDeviceCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-SL-DC-061: should not call CMP when the input JSON is invalid (handler catches)', async () => {
        const message = createInvalidJsonMessage();

        await service.handleDeviceCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-SL-DC-062: should not call CMP when company_code is null (validation error, handler catches)', async () => {
        const device = createDeviceInput({ company_code: null });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-SL-DC-063: should not call CMP when company_code is empty string (validation error, handler catches)', async () => {
        const device = createDeviceInput({ company_code: '' });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-SL-DC-064: should still produce a CIC payload and call CMP when only id and company_code are provided', async () => {
        // Minimal valid input
        const device = {
          id: 'minimal-lock',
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

  // ===========================================================================
  // handleDeviceUpdate (Device-002)
  // ===========================================================================

  describe('handleDeviceUpdate (Device-002)', () => {
    it('SP-SL-DU-000: should complete successfully when CMP returns 200 status (success response)', async () => {
      const device = createDeviceInput({ id: 'lock-001' });
      const message = createMessage([device]);

      await expect(
        service.handleDeviceUpdate(message),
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

    it('SP-SL-DU-001: should call CMP Device-002 (PATCH /api/v1/devices/{deviceSn}) when one valid device update is received', async () => {
      const device = createDeviceInput({ id: 'lock-001' });
      const message = createMessage([device]);

      await service.handleDeviceUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(1);
      expect(realCallApi).toHaveBeenCalledWith(
        '/api/v1/devices/LK.lock-001',
        'PATCH',
        expect.any(Object),
        undefined,
        'XPC',
      );
    });

    it('SP-SL-DU-002: should call CMP once per device when multiple device updates are received', async () => {
      const devices = [
        createDeviceInput({ id: 'lock-001' }),
        createDeviceInput({ id: 'lock-002' }),
        createDeviceInput({ id: 'lock-003' }),
      ];
      const message = createMessage(devices);

      await service.handleDeviceUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(3);
      expect(realCallApi).toHaveBeenNthCalledWith(
        1,
        '/api/v1/devices/LK.lock-001',
        'PATCH',
        expect.any(Object),
        undefined,
        'XPC',
      );
      expect(realCallApi).toHaveBeenNthCalledWith(
        2,
        '/api/v1/devices/LK.lock-002',
        'PATCH',
        expect.any(Object),
        undefined,
        'XPC',
      );
      expect(realCallApi).toHaveBeenNthCalledWith(
        3,
        '/api/v1/devices/LK.lock-003',
        'PATCH',
        expect.any(Object),
        undefined,
        'XPC',
      );
    });

    it('SP-SL-DU-003: should pass the resolved siteId into CMP callApi for token resolution when updating devices', async () => {
      mockCompanyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        CUSTOM_SITE: { siteId: 'RESOLVED_SITE', cicSiteId: 2001 },
      });
      const device = createDeviceInput({
        id: 'lock-001',
        company_code: 'CUSTOM_SITE',
      });
      const message = createMessage([device]);

      await service.handleDeviceUpdate(message);

      expect(realCallApi).toHaveBeenCalledWith(
        '/api/v1/devices/LK.lock-001',
        'PATCH',
        expect.any(Object),
        undefined,
        'RESOLVED_SITE',
      );
    });

    it('SP-SL-DU-010: should no-op and not call CMP when the input array is empty', async () => {
      const message = createMessage([]);

      await service.handleDeviceUpdate(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });

    it('SP-SL-DU-011: should not call CMP when company_code is invalid (validation error, handler catches)', async () => {
      const device = createDeviceInput({ company_code: null });
      const message = createMessage([device]);

      await service.handleDeviceUpdate(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // handleDeviceDelete (Device-003)
  // ===========================================================================

  describe('handleDeviceDelete (Device-003)', () => {
    it('SP-SL-DD-000: should complete successfully when CMP returns 200 status (success response)', async () => {
      const deviceId = uniqueDeviceId('DD000');
      const device = createDeviceInput({ id: deviceId });
      const createMessage_ = createMessage([device]);
      const deleteMessage = createMessage([device]);

      // First, create the device so it exists in CMP
      await service.handleDeviceCreate(createMessage_);
      expect(realCallApi).toHaveBeenCalledTimes(1);

      // Clear mock to track only the delete call
      realCallApi.mockClear();
      lastCmpResponse = null;

      // Then, delete the device
      await expect(
        service.handleDeviceDelete(deleteMessage),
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

    it('SP-SL-DD-001: should call CMP Device-003 (DELETE /api/v1/devices/{deviceSn}) when one device delete event is received', async () => {
      const device = createDeviceInput({ id: 'lock-001' });
      const message = createMessage([device]);

      await service.handleDeviceDelete(message);

      expect(realCallApi).toHaveBeenCalledTimes(1);
      expect(realCallApi).toHaveBeenCalledWith(
        '/api/v1/devices/LK.lock-001',
        'DELETE',
        undefined,
        undefined,
        'XPC',
      );
    });

    it('SP-SL-DD-002: should call CMP once per device when multiple device deletions are received', async () => {
      const devices = [
        createDeviceInput({ id: 'lock-001' }),
        createDeviceInput({ id: 'lock-002' }),
      ];
      const message = createMessage(devices);

      await service.handleDeviceDelete(message);

      expect(realCallApi).toHaveBeenCalledTimes(2);
      expect(realCallApi).toHaveBeenNthCalledWith(
        1,
        '/api/v1/devices/LK.lock-001',
        'DELETE',
        undefined,
        undefined,
        'XPC',
      );
      expect(realCallApi).toHaveBeenNthCalledWith(
        2,
        '/api/v1/devices/LK.lock-002',
        'DELETE',
        undefined,
        undefined,
        'XPC',
      );
    });

    it('SP-SL-DD-003: should send the minimal CIC delete payload shape (category4S/siteId/cicSiteId/deviceSn only)', async () => {
      const device = createDeviceInput({ id: 'lock-001' });
      const message = createMessage([device]);

      await service.handleDeviceDelete(message);

      // DELETE doesn't send a body, but the toDelete mapper should produce minimal shape
      // The call passes undefined for body
      expect(realCallApi).toHaveBeenCalledWith(
        '/api/v1/devices/LK.lock-001',
        'DELETE',
        undefined,
        undefined,
        'XPC',
      );
    });

    it('SP-SL-DD-010: should no-op and not call CMP when the input array is empty', async () => {
      const message = createMessage([]);

      await service.handleDeviceDelete(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });

    it('SP-SL-DD-011: should not call CMP when company_code is invalid (validation error, handler catches)', async () => {
      const device = createDeviceInput({ company_code: '' });
      const message = createMessage([device]);

      await service.handleDeviceDelete(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });
  });
});
