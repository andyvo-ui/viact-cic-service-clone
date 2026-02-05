/**
 * Scaffold Push Service - Device E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Device-001/002/003
 * Category: scaffold-coupler (Appendix B p.113)
 *
 * Tests handleDeviceCreate, handleDeviceUpdate, handleDeviceDelete handlers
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
  createDeviceInput,
  createMessage,
  createInvalidJsonMessage,
  assertDevicePayloadStructure,
  assertScaffoldDeviceSn,
  assertScaffoldCategory,
  assertValidDeviceType,
  assertIso8601,
  DEFAULT_SITE_MAPPING,
  EMPTY_SITE_MAPPING,
} from './fixtures/scaffold-push.fixtures';

// Generate unique ID with test case prefix and timestamp to avoid CMP duplicate ID errors
let suiteToken: string;
let testRunId: string;
beforeAll(async () => {
  suiteToken = await getCmpAccessToken();
  testRunId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
});

function uniqueDeviceId(testCase: string): string {
  return `scaffold-${testCase}-${testRunId}`;
}

describe('Scaffold Push Service - Devices (E2E)', () => {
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
  // handleDeviceCreate (Device-001)
  // ===========================================================================

  describe('handleDeviceCreate (Device-001)', () => {
    describe('CMP API Contract', () => {
      it('SP-SC-DC-000: should complete successfully when CMP returns 200 status (success response)', async () => {
        const device = createDeviceInput({
          device_id: 'scaffold-001',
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

      it('SP-SC-DC-001: should call CMP Device-001 (POST /api/v1/devices) when one valid device is received and site mapping exists', async () => {
        const device = createDeviceInput({
          device_id: 'scaffold-001',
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

      it('SP-SC-DC-002: should fall back siteId=company_code and omit cicSiteId when no site mapping exists', async () => {
        mockCompanyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue(
          EMPTY_SITE_MAPPING,
        );
        const device = createDeviceInput({
          device_id: 'scaffold-001',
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

      it('SP-SC-DC-003: should send one CMP POST with an array body when multiple devices are received', async () => {
        const devices = [
          createDeviceInput({ device_id: 'scaffold-001' }),
          createDeviceInput({ device_id: 'scaffold-002' }),
          createDeviceInput({ device_id: 'scaffold-003' }),
        ];
        const message = createMessage(devices);

        await service.handleDeviceCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as unknown[];
        expect(payload).toHaveLength(3);
      });

      it('SP-SC-DC-004: should set category4S=scaffold-coupler for all created devices', async () => {
        const device = createDeviceInput();
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertScaffoldCategory(payload[0].category4S as string);
      });

      it('SP-SC-DC-005: should output pushAt in ISO 8601 with timezone', async () => {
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

      it('SP-SC-DC-006: should encode deviceProperties.deviceSn as SC.{device_id}', async () => {
        const device = createDeviceInput({ device_id: 'my-scaffold-id' });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        assertScaffoldDeviceSn(dp.deviceSn as string, 'my-scaffold-id');
      });
    });

    describe('deviceType Mapping (Appendix B)', () => {
      // According to CIC docs Appendix B p.113:
      // deviceType must be 1, 2, or 3 (not 0)
      // 1 = 兩分 (Two parts/Two points)
      // 2 = 七仔 (Seven children/Seven points)
      // 3 = 吊繩 (Hanging rope/Sling)
      it('SP-SC-DC-010: should return deviceType according to CIC docs (1, 2, or 3 only, not 0)', async () => {
        const device = createDeviceInput();
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        const deviceType = dp.deviceType as number;

        // CIC docs requirement: deviceType must be 1, 2, or 3
        // Current code returns 0 (UNKNOWN) - this is a discrepancy
        expect([1, 2, 3]).toContain(deviceType);
        // Note: If test fails, code is returning 0 which doesn't match CIC docs
      });
    });

    describe('direction Mapping (Appendix B)', () => {
      // According to CIC docs Appendix B p.113:
      // direction must be a string with actual direction values
      // Not "N/A" as default
      it('SP-SC-DC-011: should return direction according to CIC docs (actual direction, not "N/A")', async () => {
        const device = createDeviceInput();
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        const direction = dp.direction as string;

        // CIC docs requirement: direction must be actual direction (e.g., "North", "East")
        // Current code returns "N/A" - this is a discrepancy
        expect(direction).not.toBe('N/A');
        expect(typeof direction).toBe('string');
        expect(direction.length).toBeGreaterThan(0);
      });
    });

    describe('expirationTime Mapping (Appendix B)', () => {
      // According to CIC docs Appendix B p.113:
      // expirationTime must be actual device expiration timestamp (ISO 8601)
      // Not default "1970-01-01T00:00:00Z"
      it('SP-SC-DC-012: should return expirationTime according to CIC docs (actual timestamp, not default)', async () => {
        const device = createDeviceInput({
          last_data_timestamp: new Date('2025-12-31T23:59:59Z'),
        });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        const expirationTime = dp.expirationTime as string;

        // CIC docs requirement: expirationTime must be actual expiration timestamp
        // Current code returns "1970-01-01T00:00:00Z" - this is a discrepancy
        expect(expirationTime).not.toBe('1970-01-01T00:00:00Z');
        assertIso8601(expirationTime, 'expirationTime');
      });
    });

    describe('deviceName Mapping', () => {
      it('SP-SC-DC-020: should use deviceProperties.deviceName when name is provided', async () => {
        const device = createDeviceInput({ name: 'My Custom Scaffold' });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.deviceName).toBe('My Custom Scaffold');
      });

      it('SP-SC-DC-021: should fall back deviceName to "N/A" when name is null', async () => {
        const device = createDeviceInput({ name: null });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.deviceName).toBe('N/A');
      });

      it('SP-SC-DC-022: should fall back deviceName to "N/A" when name is undefined', async () => {
        const device = createDeviceInput({ name: undefined });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.deviceName).toBe('N/A');
      });
    });

    describe('Additional Properties', () => {
      it('SP-SC-DC-030: should include locationDesc in additionalProperties when location is provided', async () => {
        const device = createDeviceInput({ location: 'Location A' });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].additionalProperties as Record<string, unknown>;
        expect(ap.locationDesc).toBe('Location A');
      });

      it('SP-SC-DC-031: should default locationDesc to "N/A" when location is missing', async () => {
        const device = createDeviceInput({ location: null });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].additionalProperties as Record<string, unknown>;
        expect(ap.locationDesc).toBe('N/A');
      });

      it('SP-SC-DC-032: should return remark according to CIC docs (actual value, not "N/A")', async () => {
        const device = createDeviceInput();
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].additionalProperties as Record<string, unknown>;
        const remark = ap.remark as string;

        // CIC docs requirement: remark should be actual remark value
        // Current code returns "N/A" - this is a discrepancy
        // Note: If remark is optional and not available, it may be undefined
        if (remark !== undefined) {
          expect(remark).not.toBe('N/A');
          expect(typeof remark).toBe('string');
        }
      });
    });

    describe('Edge Cases', () => {
      it('SP-SC-DC-060: should no-op and not call CMP when the input array is empty', async () => {
        const message = createMessage([]);

        await service.handleDeviceCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-SC-DC-061: should not call CMP when the input JSON is invalid (handler catches)', async () => {
        const message = createInvalidJsonMessage();

        await service.handleDeviceCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-SC-DC-062: should not call CMP when company_code is null (validation error, handler catches)', async () => {
        const device = createDeviceInput({ company_code: null });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-SC-DC-063: should not call CMP when company_code is empty string (validation error, handler catches)', async () => {
        const device = createDeviceInput({ company_code: '' });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });
    });
  });

  // ===========================================================================
  // handleDeviceUpdate (Device-002)
  // ===========================================================================

  describe('handleDeviceUpdate (Device-002)', () => {
    it('SP-SC-DU-000: should complete successfully when CMP returns 200 status (success response)', async () => {
      const device = createDeviceInput({ device_id: 'scaffold-001' });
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

    it('SP-SC-DU-001: should call CMP Device-002 (PATCH /api/v1/devices/{deviceSn}) when one valid device update is received', async () => {
      const device = createDeviceInput({ device_id: 'scaffold-001' });
      const message = createMessage([device]);

      await service.handleDeviceUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(1);
      expect(realCallApi).toHaveBeenCalledWith(
        '/api/v1/devices/SC.scaffold-001',
        'PATCH',
        expect.any(Object),
        undefined,
        'XPC',
      );
    });

    it('SP-SC-DU-002: should call CMP once per device when multiple device updates are received', async () => {
      const devices = [
        createDeviceInput({ device_id: 'scaffold-001' }),
        createDeviceInput({ device_id: 'scaffold-002' }),
        createDeviceInput({ device_id: 'scaffold-003' }),
      ];
      const message = createMessage(devices);

      await service.handleDeviceUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(3);
    });

    it('SP-SC-DU-010: should no-op and not call CMP when the input array is empty', async () => {
      const message = createMessage([]);

      await service.handleDeviceUpdate(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // handleDeviceDelete (Device-003)
  // ===========================================================================

  describe('handleDeviceDelete (Device-003)', () => {
    it('SP-SC-DD-000: should complete successfully when CMP returns 200 status (success response)', async () => {
      const deviceId = uniqueDeviceId('DD000');
      const device = createDeviceInput({ device_id: deviceId });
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

    it('SP-SC-DD-001: should call CMP Device-003 (DELETE /api/v1/devices/{deviceSn}) when one device delete event is received', async () => {
      const device = createDeviceInput({ device_id: 'scaffold-001' });
      const message = createMessage([device]);

      await service.handleDeviceDelete(message);

      expect(realCallApi).toHaveBeenCalledTimes(1);
      expect(realCallApi).toHaveBeenCalledWith(
        '/api/v1/devices/SC.scaffold-001',
        'DELETE',
        undefined,
        undefined,
        'XPC',
      );
    });

    it('SP-SC-DD-002: should call CMP once per device when multiple device deletions are received', async () => {
      const devices = [
        createDeviceInput({ device_id: 'scaffold-001' }),
        createDeviceInput({ device_id: 'scaffold-002' }),
      ];
      const message = createMessage(devices);

      await service.handleDeviceDelete(message);

      expect(realCallApi).toHaveBeenCalledTimes(2);
    });

    it('SP-SC-DD-010: should no-op and not call CMP when the input array is empty', async () => {
      const message = createMessage([]);

      await service.handleDeviceDelete(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });
  });
});
