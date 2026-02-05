/**
 * MEWP Push Service - Device E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Device-001/002/003
 * Category: mewp (Appendix B)
 *
 * Tests handleDeviceCreate, handleDeviceUpdate, handleDeviceDelete handlers
 * with real CMP API calls to verify CIC payload contract and HTTP 200 response.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/sequelize';
import { MewpPushService } from '../../src/modules/mewp/services/mewp-push.service';
import { MewpDeviceMapper } from '../../src/modules/mewp/mappers/mewp-device.mapper';
import { MewpAlertMapper } from '../../src/modules/mewp/mappers/mewp-alert.mapper';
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
  assertMewpCategory,
  assertMewpDeviceSn,
  assertIso8601,
  DEFAULT_SITE_MAPPING,
  EMPTY_SITE_MAPPING,
} from './fixtures/mewp-push.fixtures';
import MewpDevice from '../../src/modules/mewp/entities/mewp-device.entity';

// Generate unique ID with test case prefix and timestamp to avoid CMP duplicate ID errors
let suiteToken: string;
let testRunId: string;
beforeAll(async () => {
  suiteToken = await getCmpAccessToken();
  testRunId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
});

function uniqueDeviceId(testCase: string): string {
  return `mewp-${testCase}-${testRunId}`;
}

describe('MEWP Push Service - Devices (E2E)', () => {
  let service: MewpPushService;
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
      if (key === 'rabbitmq.routingKey.mewp') {
        return {
          deviceCreate: 'device.create',
          deviceUpdate: 'device.update',
          deviceDelete: 'device.delete',
          alertCreate: 'alert.create',
          alertUpdate: 'alert.update',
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
        MewpPushService,
        MewpDeviceMapper,
        MewpAlertMapper,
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
          provide: getModelToken(MewpDevice),
          useValue: {
            findAll: jest.fn().mockResolvedValue([]),
          },
        },
      ],
    }).compile();

    service = module.get<MewpPushService>(MewpPushService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ===========================================================================
  // handleDeviceCreate (Device-001)
  // ===========================================================================

  describe('handleDeviceCreate (Device-001)', () => {
    describe('CMP API Contract', () => {
      it('SP-M-DC-000: should complete successfully when CMP returns 200 status (success response)', async () => {
        const device = createDeviceInput({
          device_id: uniqueDeviceId('DC000'),
          company_code: 'XPC',
        });
        const message = createMessage([device]);

        await expect(
          service.handleDeviceCreate(message),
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

      it('SP-M-DC-001: should call CMP Device-001 (POST /api/v1/devices) when one valid device is received and site mapping exists', async () => {
        const device = createDeviceInput({
          device_id: uniqueDeviceId('DC001'),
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

      it('SP-M-DC-002: should fall back siteId=company_code and omit cicSiteId when no site mapping exists', async () => {
        mockCompanyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue(
          EMPTY_SITE_MAPPING,
        );
        const device = createDeviceInput({
          device_id: uniqueDeviceId('DC002'),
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

      it('SP-M-DC-003: should send one CMP POST with an array body when multiple devices are received', async () => {
        const devices = [
          createDeviceInput({ device_id: uniqueDeviceId('DC003-1') }),
          createDeviceInput({ device_id: uniqueDeviceId('DC003-2') }),
          createDeviceInput({ device_id: uniqueDeviceId('DC003-3') }),
        ];
        const message = createMessage(devices);

        await service.handleDeviceCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as unknown[];
        expect(payload).toHaveLength(3);
      });

      it('SP-M-DC-004: should set category4S=mewp for all created devices', async () => {
        const device = createDeviceInput();
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertMewpCategory(payload[0].category4S as string);
      });

      it('SP-M-DC-005: should encode deviceSn as MW.{device_id}', async () => {
        const device = createDeviceInput({
          device_id: 'my-mewp-device',
        });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        assertMewpDeviceSn(dp.deviceSn as string, 'my-mewp-device');
      });

      it('SP-M-DC-006: should output pushAt in ISO 8601 with timezone', async () => {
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
    });

    describe('deviceProperties Mapping (Appendix B)', () => {
      it('SP-M-DC-010: should map device_id to deviceProperties.deviceSn (encoded as MW.{device_id})', async () => {
        const device = createDeviceInput({
          device_id: 'my-device-123',
        });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        assertMewpDeviceSn(dp.deviceSn as string, 'my-device-123');
      });

      it('SP-M-DC-011: should map name to deviceProperties.deviceName', async () => {
        const device = createDeviceInput({
          name: 'My MEWP Device',
        });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.deviceName).toBe('My MEWP Device');
      });

      it('SP-M-DC-012: should default deviceName to "N/A" when name is empty or null', async () => {
        const device = createDeviceInput({
          name: '',
        });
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

    describe('additionalProperties Mapping (Appendix B)', () => {
      it('SP-M-DC-020: should map remark to additionalProperties.remark', async () => {
        const device = createDeviceInput({
          remark: 'Test remark',
        });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].additionalProperties as Record<string, unknown>;
        expect(ap.remark).toBe('Test remark');
      });

      it('SP-M-DC-021: should default remark to "N/A" when remark is empty or null', async () => {
        const device = createDeviceInput({
          remark: '',
        });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].additionalProperties as Record<string, unknown>;
        expect(ap.remark).toBe('N/A');
      });
    });

    describe('Edge Cases', () => {
      it('SP-M-DC-060: should no-op and not call CMP when the input array is empty', async () => {
        const message = createMessage([]);

        await service.handleDeviceCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-M-DC-061: should not call CMP when the input JSON is invalid (handler catches)', async () => {
        const message = createInvalidJsonMessage();

        await expect(service.handleDeviceCreate(message)).rejects.toThrow();

        expect(realCallApi).not.toHaveBeenCalled();
      });
    });
  });

  // ===========================================================================
  // handleDeviceUpdate (Device-002)
  // ===========================================================================

  describe('handleDeviceUpdate (Device-002)', () => {
    it('SP-M-DU-000: should complete successfully when CMP returns 200 status (success response)', async () => {
      const device = createDeviceInput({
        device_id: uniqueDeviceId('DU000'),
      });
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

    it('SP-M-DU-001: should call CMP Device-002 (PATCH /api/v1/devices/{deviceSn}) when one valid device update is received', async () => {
      const deviceId = uniqueDeviceId('DU001');
      const device = createDeviceInput({ device_id: deviceId });
      const message = createMessage([device]);

      await service.handleDeviceUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(1);
      expect(realCallApi).toHaveBeenCalledWith(
        `/api/v1/devices/MW.${deviceId}`,
        'PATCH',
        expect.any(Object),
        undefined,
        'XPC',
      );
    });

    it('SP-M-DU-002: should call CMP once per device when multiple device updates are received', async () => {
      const devices = [
        createDeviceInput({ device_id: uniqueDeviceId('DU002-1') }),
        createDeviceInput({ device_id: uniqueDeviceId('DU002-2') }),
        createDeviceInput({ device_id: uniqueDeviceId('DU002-3') }),
      ];
      const message = createMessage(devices);

      await service.handleDeviceUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(3);
    });

    it('SP-M-DU-010: should no-op and not call CMP when the input array is empty', async () => {
      const message = createMessage([]);

      await service.handleDeviceUpdate(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // handleDeviceDelete (Device-003)
  // ===========================================================================

  describe('handleDeviceDelete (Device-003)', () => {
    it('SP-M-DD-000: should complete successfully when CMP returns 200 status (success response)', async () => {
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

    it('SP-M-DD-001: should call CMP Device-003 (DELETE /api/v1/devices/{deviceSn}) when one device delete event is received', async () => {
      const deviceId = uniqueDeviceId('DD001');
      const device = createDeviceInput({ device_id: deviceId });
      const message = createMessage([device]);

      await service.handleDeviceDelete(message);

      expect(realCallApi).toHaveBeenCalledTimes(1);
      expect(realCallApi).toHaveBeenCalledWith(
        `/api/v1/devices/MW.${deviceId}`,
        'DELETE',
        undefined,
        undefined,
        'XPC',
      );
    });

    it('SP-M-DD-002: should call CMP once per device when multiple device deletions are received', async () => {
      const devices = [
        createDeviceInput({ device_id: uniqueDeviceId('DD002-1') }),
        createDeviceInput({ device_id: uniqueDeviceId('DD002-2') }),
      ];
      const message = createMessage(devices);

      await service.handleDeviceDelete(message);

      expect(realCallApi).toHaveBeenCalledTimes(2);
    });

    it('SP-M-DD-010: should no-op and not call CMP when the input array is empty', async () => {
      const message = createMessage([]);

      await service.handleDeviceDelete(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });
  });
});
