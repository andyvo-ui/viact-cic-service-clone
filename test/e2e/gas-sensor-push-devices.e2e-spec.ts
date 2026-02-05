/**
 * Gas Sensor (confined-space) Push Service - Device E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Device-001/002/003
 * Category: confined-space (Appendix B)
 *
 * Tests handleDeviceCreate, handleDeviceUpdate, handleDeviceDelete handlers
 * with real CMP API calls to verify CIC payload contract and HTTP 200 response.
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
  createDeviceInput,
  createMessage,
  createInvalidJsonMessage,
  assertConfinedSpaceDevicePayload,
  assertCsDeviceSn,
  assertValidLocationType,
  assertIso8601,
  DEFAULT_SITE_MAPPING,
  EMPTY_SITE_MAPPING,
} from './fixtures/gas-sensor-push.fixtures';

let suiteToken: string;
let testRunId: string;
beforeAll(async () => {
  suiteToken = await getCmpAccessToken();
  testRunId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
});

function uniqueDeviceId(testCase: string): string {
  return `gas-${testCase}-${testRunId}`;
}

describe('Gas Sensor Push Service - Devices (E2E)', () => {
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

  describe('handleDeviceCreate (Device-001)', () => {
    describe('CMP API Contract', () => {
      it('SP-GS-DC-000: should complete successfully when CMP returns 200 status (success response)', async () => {
        const device = createDeviceInput({
          device_id: uniqueDeviceId('DC000'),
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

      it('SP-GS-DC-001: should call CMP Device-001 (POST /api/v1/devices) when one valid device is received and site mapping exists', async () => {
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
        assertConfinedSpaceDevicePayload(payload[0] as Record<string, unknown>);
      });

      it('SP-GS-DC-002: should fall back siteId=company_code and omit cicSiteId when no site mapping exists', async () => {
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

      it('SP-GS-DC-003: should send one CMP POST with an array body when multiple devices are received', async () => {
        const devices = [
          createDeviceInput({ device_id: uniqueDeviceId('DC003a') }),
          createDeviceInput({ device_id: uniqueDeviceId('DC003b') }),
          createDeviceInput({ device_id: uniqueDeviceId('DC003c') }),
        ];
        const message = createMessage(devices);

        await service.handleDeviceCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as unknown[];
        expect(payload).toHaveLength(3);
      });

      it('SP-GS-DC-004: should set category4S=confined-space for all created devices', async () => {
        const device = createDeviceInput({
          device_id: uniqueDeviceId('DC004'),
        });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload[0].category4S).toBe('confined-space');
      });

      it('SP-GS-DC-005: should output pushAt in ISO 8601 with timezone', async () => {
        const device = createDeviceInput({
          device_id: uniqueDeviceId('DC005'),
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

      it('SP-GS-DC-006: should encode deviceProperties.deviceSn as CS.{device_id}', async () => {
        const device = createDeviceInput({
          device_id: 'my-gas-sensor-id',
        });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        assertCsDeviceSn(dp.deviceSn as string, 'my-gas-sensor-id');
      });
    });

    describe('parent_type / locationType Mapping', () => {
      it('SP-GS-DC-007: should map parent_type=floor to locationType=2 (Floor plan)', async () => {
        const device = createDeviceInput({
          device_id: uniqueDeviceId('DC007'),
          parent_type: 'floor',
          longitude: 100,
          latitude: 200,
        });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.locationType).toBe(2);
        assertValidLocationType(dp.locationType as number);
        const ap = payload[0].additionalProperties as Record<string, unknown>;
        expect(ap.planX).toBe('100');
        expect(ap.planY).toBe('200');
      });

      it('SP-GS-DC-008: should map parent_type=null/other to locationType=1 (GPS)', async () => {
        const device = createDeviceInput({
          device_id: uniqueDeviceId('DC008'),
          parent_type: null,
          longitude: 114.1694,
          latitude: 22.3193,
        });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.locationType).toBe(1);
        const ap = payload[0].additionalProperties as Record<string, unknown>;
        expect(ap.longitude).toBe('114.1694');
        expect(ap.latitude).toBe('22.3193');
      });
    });

    describe('deviceName Mapping', () => {
      it('SP-GS-DC-010: should use deviceProperties.deviceName when name is provided', async () => {
        const device = createDeviceInput({
          device_id: uniqueDeviceId('DC010'),
          name: 'My Custom Gas Sensor',
        });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.deviceName).toBe('My Custom Gas Sensor');
      });

      it('SP-GS-DC-011: should fall back deviceName to device_id when name is null', async () => {
        const device = createDeviceInput({
          device_id: 'gas-123',
          name: null as unknown as string,
        });
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const dp = payload[0].deviceProperties as Record<string, unknown>;
        expect(dp.deviceName).toBe('gas-123');
      });
    });

    describe('Edge Cases', () => {
      it('SP-GS-DC-020: should no-op and not call CMP when the input array is empty', async () => {
        const message = createMessage([]);

        await service.handleDeviceCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-GS-DC-021: should not call CMP when the input JSON is invalid (handler catches)', async () => {
        const message = createInvalidJsonMessage();

        await expect(service.handleDeviceCreate(message)).rejects.toThrow();
        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-GS-DC-022: should not call CMP when company_code is null (validation error)', async () => {
        const device = createDeviceInput({
          device_id: uniqueDeviceId('DC022'),
          company_code: null as unknown as string,
        });
        const message = createMessage([device]);

        await expect(service.handleDeviceCreate(message)).rejects.toThrow();
        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-GS-DC-023: should produce CIC payload and call CMP when minimal required fields are provided', async () => {
        const device = {
          device_id: uniqueDeviceId('DC023'),
          company_code: 'XPC',
          alias: null,
          name: 'Minimal',
          created_at: new Date(),
          updated_at: new Date(),
        };
        const message = createMessage([device]);

        await service.handleDeviceCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertConfinedSpaceDevicePayload(payload[0]);
      });
    });
  });

  describe('handleDeviceUpdate (Device-002)', () => {
    it('SP-GS-DU-001: should call CMP Device-002 (PATCH /api/v1/devices/{deviceSn}) when one valid device update is received', async () => {
      const device = createDeviceInput({
        device_id: uniqueDeviceId('DU001'),
        company_code: 'XPC',
      });
      const message = createMessage([device]);

      await service.handleDeviceUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(1);
      expect(realCallApi).toHaveBeenCalledWith(
        `/api/v1/devices/CS.${device.device_id}`,
        'PATCH',
        expect.any(Object),
        undefined,
        'XPC',
      );
    });

    it('SP-GS-DU-002: should call CMP once per device when multiple device updates are received', async () => {
      const devices = [
        createDeviceInput({ device_id: uniqueDeviceId('DU002a') }),
        createDeviceInput({ device_id: uniqueDeviceId('DU002b') }),
      ];
      const message = createMessage(devices);

      await service.handleDeviceUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(2);
      expect(realCallApi).toHaveBeenNthCalledWith(
        1,
        `/api/v1/devices/CS.${devices[0].device_id}`,
        'PATCH',
        expect.any(Object),
        undefined,
        'XPC',
      );
      expect(realCallApi).toHaveBeenNthCalledWith(
        2,
        `/api/v1/devices/CS.${devices[1].device_id}`,
        'PATCH',
        expect.any(Object),
        undefined,
        'XPC',
      );
    });

    it('SP-GS-DU-010: should no-op and not call CMP when the input array is empty', async () => {
      const message = createMessage([]);

      await service.handleDeviceUpdate(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });

    it('SP-GS-DU-011: should not call CMP when company_code is invalid', async () => {
      const device = createDeviceInput({
        device_id: uniqueDeviceId('DU011'),
        company_code: null as unknown as string,
      });
      const message = createMessage([device]);

      await expect(service.handleDeviceUpdate(message)).rejects.toThrow();
      expect(realCallApi).not.toHaveBeenCalled();
    });
  });

  describe('handleDeviceDelete (Device-003)', () => {
    it('SP-GS-DD-001: should call CMP Device-003 (DELETE /api/v1/devices/{deviceSn}) when one device delete event is received', async () => {
      const deviceId = uniqueDeviceId('DD001');
      const device = createDeviceInput({ device_id: deviceId });
      const createMsg = createMessage([device]);
      const deleteMsg = createMessage([device]);

      await service.handleDeviceCreate(createMsg);
      expect(realCallApi).toHaveBeenCalledTimes(1);
      realCallApi.mockClear();
      lastCmpResponse = null;

      await service.handleDeviceDelete(deleteMsg);

      expect(realCallApi).toHaveBeenCalledTimes(1);
      expect(realCallApi).toHaveBeenCalledWith(
        `/api/v1/devices/CS.${deviceId}`,
        'DELETE',
        undefined,
        undefined,
        'XPC',
      );
    });

    it('SP-GS-DD-002: should call CMP once per device when multiple device deletions are received', async () => {
      const d1 = createDeviceInput({ device_id: uniqueDeviceId('DD002a') });
      const d2 = createDeviceInput({ device_id: uniqueDeviceId('DD002b') });
      await service.handleDeviceCreate(createMessage([d1, d2]));
      realCallApi.mockClear();

      await service.handleDeviceDelete(createMessage([d1, d2]));

      expect(realCallApi).toHaveBeenCalledTimes(2);
    });

    it('SP-GS-DD-010: should no-op and not call CMP when the input array is empty', async () => {
      const message = createMessage([]);

      await service.handleDeviceDelete(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });

    it('SP-GS-DD-011: should not call CMP when company_code is invalid', async () => {
      const device = createDeviceInput({
        device_id: uniqueDeviceId('DD011'),
        company_code: null as unknown as string,
      });
      const message = createMessage([device]);

      await expect(service.handleDeviceDelete(message)).rejects.toThrow();
      expect(realCallApi).not.toHaveBeenCalled();
    });
  });
});
