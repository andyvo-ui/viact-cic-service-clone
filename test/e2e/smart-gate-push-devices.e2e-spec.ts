/**
 * Smart Gate Push Service - Device E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Device-001/002/003
 * Category: others (Smart Gate encoded as SMART_GATE, projected as OTHERS)
 *
 * Tests handleDeviceCreate, handleDeviceUpdate, handleDeviceDelete handlers
 * with real CMP API calls to verify CIC payload contract and HTTP 200 response.
 */
import { SmartGatePushService } from '../../src/modules/smart-gate/services/smart-gate-push.service';
import { ObjectMapping } from '../../src/database/models/object-mapping.model';
import {
  createSmartGatePushTestModule,
  SmartGatePushTestContext,
} from './support/push-test.module';
import {
  callCmpApi,
  CicResponseCode,
  getCmpAccessToken,
} from './helpers/cmp-auth.helper';
import {
  createSmartGateDevice,
  createPushMessage,
  createInvalidJsonPushMessage,
  EMPTY_SITE_MAPPING,
} from './support/smart-gate-push.fixtures';
import {
  assertDevicePayloadStructure,
  assertIso8601,
  assertSmartGateDeviceSn,
} from './support/cic-assertions';
import moment from 'moment-timezone';
import { CicDeviceCategory } from 'src/modules/mcp/enums/device-category.enum';
import { encodeDeviceSn } from '../../src/modules/device/device.utils';

describe('Smart Gate Push Service - Devices (E2E)', () => {
  let suiteToken: string;
  let testRunId: string;
  let lastCmpResponse: { status: number; data: unknown } | null = null;
  let service: SmartGatePushService;
  let cmpCallApiMock: jest.Mock;
  let mockCompanyService: SmartGatePushTestContext['mockCompanyService'];

  beforeAll(async () => {
    suiteToken = await getCmpAccessToken();
    testRunId = `${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 10)}`;
  });

  function uniqueId(testCase: string): string {
    return `smart-gate-${testCase}-${testRunId}`;
  }

  beforeEach(async () => {
    lastCmpResponse = null;

    const realCallApi: jest.Mock = jest
      .fn()
      .mockImplementation(
        async (
          endpoint: string,
          method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'GET',
          data?: unknown,
        ) => {
          const response = await callCmpApi(endpoint, method, data, suiteToken);
          lastCmpResponse = response;
          return response.data;
        },
      );

    const context = await createSmartGatePushTestModule(realCallApi);
    service = context.service;
    cmpCallApiMock = context.cmpCallApiMock;
    mockCompanyService = context.mockCompanyService;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ===========================================================================
  // handleDeviceCreate (Device-001)
  // ===========================================================================

  describe('handleDeviceCreate (Device-001)', () => {
    describe('CMP API Contract', () => {
      it('SP-SG-DC-000: should complete successfully when CMP returns 200 status (success response)', async () => {
        const device = createSmartGateDevice();
        const message = createPushMessage([device]);

        await expect(
          service.handleDeviceCreate(message),
        ).resolves.toBeUndefined();

        expect(cmpCallApiMock).toHaveBeenCalledTimes(1);
        const [endpoint, method, body] = cmpCallApiMock.mock.calls[0];
        expect(endpoint).toBe('/api/v1/devices');
        expect(method).toBe('POST');

        const payload = body as Record<string, unknown>[];
        expect(payload).toHaveLength(1);
        assertDevicePayloadStructure(payload[0]);
        const deviceProperties = payload[0].deviceProperties as Record<
          string,
          unknown
        >;
        assertSmartGateDeviceSn(deviceProperties.deviceSn, device.imei);
        assertIso8601(payload[0].pushAt, 'pushAt');

        // Verify HTTP 200 status and CIC success code from real CMP API
        expect(lastCmpResponse).not.toBeNull();
        expect(lastCmpResponse!.status).toBe(200);
        const responseData = lastCmpResponse!.data as {
          code?: number;
          msg?: string;
        };
        expect(responseData.code).toBe(CicResponseCode.SUCCESS);
      });

      it('SP-SG-DC-001: should send one CMP POST with an array body when multiple devices are received', async () => {
        const devices = [
          createSmartGateDevice({ id: 'smart-gate-device-001' }),
          createSmartGateDevice({ id: 'smart-gate-device-002' }),
          createSmartGateDevice({ id: 'smart-gate-device-003' }),
        ];
        const message = createPushMessage(devices);

        await service.handleDeviceCreate(message);

        expect(cmpCallApiMock).toHaveBeenCalledTimes(1);
        const [, , body] = cmpCallApiMock.mock.calls[0];
        const payload = body as unknown[];
        expect(payload).toHaveLength(3);

        expect(lastCmpResponse).not.toBeNull();
        expect(lastCmpResponse!.status).toBe(200);
        {
          const responseData = lastCmpResponse!.data as {
            code?: number;
            msg?: string;
          };
          expect(responseData.code).toBe(CicResponseCode.SUCCESS);
        }
      });

      it('SP-SG-DC-004: should project location fields from object_mapping into deviceProperties as strings (GPS)', async () => {
        const device = createSmartGateDevice({
          object_mapping: {
            longitude: 114.16941,
            latitude: 22.31931,
          } as ObjectMapping,
        });
        const message = createPushMessage([device]);

        await service.handleDeviceCreate(message);

        const [, , body] = cmpCallApiMock.mock.calls[0];
        const payload = body as Record<string, unknown>[];
        const deviceProperties = payload[0].deviceProperties as Record<
          string,
          unknown
        >;
        const additionalProperties = payload[0].additionalProperties as Record<
          string,
          unknown
        >;
        expect(deviceProperties.locationType).toBe(1);
        expect(additionalProperties.longitude).toBe('114.16941');
        expect(additionalProperties.latitude).toBe('22.31931');
        expect(lastCmpResponse).not.toBeNull();
        expect(lastCmpResponse!.status).toBe(200);
        {
          const responseData = lastCmpResponse!.data as {
            code?: number;
            msg?: string;
          };
          expect(responseData.code).toBe(CicResponseCode.SUCCESS);
        }
      });
    });

    describe('Edge Cases', () => {
      it('SP-SG-DC-010: should no-op and not call CMP when the input array is empty', async () => {
        const message = createPushMessage<unknown[]>([]);

        await service.handleDeviceCreate(message);

        expect(cmpCallApiMock).not.toHaveBeenCalled();
      });

      it('SP-SG-DC-011: should not call CMP when the input JSON is invalid (handler catches)', async () => {
        const message = createInvalidJsonPushMessage();

        await service.handleDeviceCreate(message);

        expect(cmpCallApiMock).not.toHaveBeenCalled();
      });

      it('SP-SG-DC-012: should not call CMP when company_code is null or empty (McpService validation error, handler catches)', async () => {
        const invalidDevices = [
          {
            ...createSmartGateDevice(),
            company_code: null as unknown as string,
          },
          {
            ...createSmartGateDevice(),
            company_code: '' as unknown as string,
          },
        ];
        const message = createPushMessage(invalidDevices);

        await service.handleDeviceCreate(message);

        expect(cmpCallApiMock).not.toHaveBeenCalled();
      });
    });
  });

  // ===========================================================================
  // handleDeviceUpdate (Device-002)
  // ===========================================================================

  describe('handleDeviceUpdate (Device-002)', () => {
    it('SP-SG-DU-000: should call CMP Device-002 (PATCH /api/v1/devices/{deviceSn}) when one valid device update is received', async () => {
      const device = createSmartGateDevice();
      const message = createPushMessage([device]);
      // First, create the device so it exists in CMP
      await service.handleDeviceCreate(message);

      // Then run test it
      await service.handleDeviceUpdate(message);

      expect(cmpCallApiMock).toHaveBeenCalledTimes(2);
      const [endpoint, method, body, , siteId] = cmpCallApiMock.mock.calls[1];
      const expectedSn = encodeDeviceSn(
        CicDeviceCategory.SMART_GATE,
        device.imei,
      );

      expect(endpoint).toBe(`/api/v1/devices/${expectedSn}`);
      expect(method).toBe('PATCH');
      expect(siteId).toBe('XPC');
      assertDevicePayloadStructure(body as Record<string, unknown>);
      expect(lastCmpResponse).not.toBeNull();
      expect(lastCmpResponse!.status).toBe(200);
      const responseData = lastCmpResponse!.data as {
        code?: number;
        msg?: string;
      };
      expect(responseData.code).toBe(CicResponseCode.SUCCESS);
    });

    it('SP-SG-DU-001: should call CMP once per device when multiple updates are received', async () => {
      const devices = [
        createSmartGateDevice({ id: 'smart-gate-device-001' }),
        createSmartGateDevice({ id: 'smart-gate-device-002' }),
        createSmartGateDevice({ id: 'smart-gate-device-003' }),
      ];
      const message = createPushMessage(devices);

      await service.handleDeviceUpdate(message);

      expect(cmpCallApiMock).toHaveBeenCalledTimes(3);
      const endpoints = cmpCallApiMock.mock.calls.map((call) => call[0]);
      expect(endpoints[0]).toContain('/api/v1/devices/');
      expect(endpoints[1]).toContain('/api/v1/devices/');
      expect(endpoints[2]).toContain('/api/v1/devices/');
      expect(lastCmpResponse).not.toBeNull();
      expect(lastCmpResponse!.status).toBe(200);
      {
        const responseData = lastCmpResponse!.data as {
          code?: number;
          msg?: string;
        };
        expect(responseData.code).toBe(CicResponseCode.SUCCESS);
      }
    });

    it('SP-SG-DU-010: should no-op and not call CMP when the input array is empty', async () => {
      const message = createPushMessage<unknown[]>([]);

      await service.handleDeviceUpdate(message);

      expect(cmpCallApiMock).not.toHaveBeenCalled();
    });

    it('SP-SG-DU-011: should not call CMP when company_code is invalid (validation error, handler catches)', async () => {
      const device = {
        ...createSmartGateDevice(),
        company_code: null as unknown as string,
      };
      const message = createPushMessage([device]);

      await service.handleDeviceUpdate(message);

      expect(cmpCallApiMock).not.toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // handleDeviceDelete (Device-003)
  // ===========================================================================

  describe('handleDeviceDelete (Device-003)', () => {
    it('SP-SG-DD-000: should complete successfully when CMP returns 200 status (success response)', async () => {
      const deviceId = uniqueId('DD000');
      const imei = uniqueId('IMEI-DD000');
      const device = createSmartGateDevice({
        id: deviceId,
        imei,
      });
      const createMessage_ = createPushMessage([device]);
      const deleteMessage = createPushMessage([device]);

      // First, create the device so it exists in CMP
      await service.handleDeviceCreate(createMessage_);
      expect(cmpCallApiMock).toHaveBeenCalledTimes(1);

      // Clear mock to track only the delete call
      cmpCallApiMock.mockClear();
      lastCmpResponse = null;

      // Then, delete the device
      await expect(
        service.handleDeviceDelete(deleteMessage),
      ).resolves.toBeUndefined();

      expect(cmpCallApiMock).toHaveBeenCalledTimes(1);
      const [endpoint, method, body, , siteId] = cmpCallApiMock.mock.calls[0];
      expect(method).toBe('DELETE');
      expect(body).toBeUndefined();
      expect(siteId).toBe('XPC');
      expect(endpoint).toMatch(/^\/api\/v1\/devices\//);

      // Verify HTTP 200 status and CIC success code from real CMP API
      expect(lastCmpResponse).not.toBeNull();
      expect(lastCmpResponse!.status).toBe(200);
      const responseData = lastCmpResponse!.data as {
        code?: number;
        msg?: string;
      };
      expect(responseData.code).toBe(CicResponseCode.SUCCESS);
    });

    it('SP-SG-DD-001: should call CMP once per device when multiple devices are received', async () => {
      const devices = [createSmartGateDevice(), createSmartGateDevice()];
      const message = createPushMessage(devices);

      // first create the devices so they exist in CMP
      await service.handleDeviceCreate(message);

      // then test delete the devices
      await service.handleDeviceDelete(message);

      expect(cmpCallApiMock).toHaveBeenCalledTimes(3);
      expect(lastCmpResponse).not.toBeNull();
      expect(lastCmpResponse!.status).toBe(200);
      {
        const responseData = lastCmpResponse!.data as {
          code?: number;
          msg?: string;
        };
        expect(responseData.code).toBe(CicResponseCode.SUCCESS);
      }
    });

    it('SP-SG-DD-002: should send minimal delete payload shape through mapper (category4S/siteId/cicSiteId/deviceSn)', async () => {
      const deviceId = uniqueId('DD002');
      const imei = uniqueId('IMEI-DD002');
      const device = createSmartGateDevice({
        id: deviceId,
        imei,
      });
      const message = createPushMessage([device]);

      // first create the device so it exists in CMP
      await service.handleDeviceCreate(message);

      // delete the device (mapper will produce minimal payload internally)
      await service.handleDeviceDelete(message);

      expect(cmpCallApiMock).toHaveBeenCalledTimes(2);
      const [endpoint, method, body, , siteId] = cmpCallApiMock.mock.calls[1];
      const expectedSn = encodeDeviceSn(CicDeviceCategory.SMART_GATE, imei);
      expect(method).toBe('DELETE');
      expect(body).toBeUndefined();
      expect(lastCmpResponse).not.toBeNull();
      expect(lastCmpResponse!.status).toBe(200);
      {
        const responseData = lastCmpResponse!.data as {
          code?: number;
          msg?: string;
        };
        expect(responseData.code).toBe(CicResponseCode.SUCCESS);
      }
      expect(siteId).toBe('XPC');
      expect(endpoint).toBe(`/api/v1/devices/${expectedSn}`);
    });

    it('SP-SG-DD-010: should no-op and not call CMP when the input array is empty', async () => {
      const message = createPushMessage<unknown[]>([]);

      await service.handleDeviceDelete(message);

      expect(cmpCallApiMock).not.toHaveBeenCalled();
    });

    it('SP-SG-DD-011: should not call CMP when company_code is invalid (validation error, handler catches)', async () => {
      const device = {
        ...createSmartGateDevice(),
        company_code: '' as unknown as string,
      };
      const message = createPushMessage([device]);

      await service.handleDeviceDelete(message);

      expect(cmpCallApiMock).not.toHaveBeenCalled();
    });
  });
});
