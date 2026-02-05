/**
 * Smart Lock Push Service - Alert E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Alert-001/002
 * Category: lock-key (Appendix E)
 *
 * Tests handleAlertCreate, handleAlertUpdate handlers
 * with real CMP API calls to verify CIC payload contract and HTTP 200 response.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import moment from 'moment-timezone';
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
  getCmpAccessToken,
} from './helpers/cmp-auth.helper';
import {
  createAlertInput,
  createDeviceInput,
  createMessage,
  createInvalidJsonMessage,
  assertAlertPayloadStructure,
  assertLockKeyDeviceSn,
  assertLockKeyCategory,
  assertValidAlertLevel,
  assertValidAlertStatus,
  assertAlertMessageLocales,
  assertIso8601,
  ALERT_TYPE_CASES,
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

function uniqueAlertId(testCase: string): string {
  return `alert-${testCase}-${testRunId}`;
}

/** Shared device id created before tests; use for alerts so CMP has the device. */
const SHARED_LOCK_DEVICE_ID = `lock-e2e-shared-${moment().format('YYYYMMDDHHmmssSSS')}`;

describe('Smart Lock Push Service - Alerts (E2E)', () => {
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

    // Ensure a shared device exists on CMP before pushing alerts to avoid "device not found" errors.
    const device = createDeviceInput({
      id: SHARED_LOCK_DEVICE_ID,
      company_code: 'XPC',
    });
    await service.handleDeviceCreate(createMessage([device]));
    // Clear mocks so individual tests only observe alert calls, not device create.
    realCallApi.mockClear();
    lastCmpResponse = null;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ===========================================================================
  // handleAlertCreate (Alert-001)
  // ===========================================================================

  describe('handleAlertCreate (Alert-001)', () => {
    describe('CMP API Contract', () => {
      it('SP-SL-AC-000: should complete successfully when CMP returns 200 status (success response)', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC000'),
          asset_id: SHARED_LOCK_DEVICE_ID,
        });
        const message = createMessage([alert]);

        await expect(
          service.handleAlertCreate(message),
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

      it('SP-SL-AC-001: should call CMP Alert-001 (POST /api/v1/alerts) with an array body when one valid alert event is received', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC001'),
          asset_id: SHARED_LOCK_DEVICE_ID,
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

      it('SP-SL-AC-002: should call CMP once with an array body when multiple valid alert events are received', async () => {
        const alerts = [
          createAlertInput({
            id: uniqueAlertId('AC002-1'),
            asset_id: SHARED_LOCK_DEVICE_ID,
          }),
          createAlertInput({
            id: uniqueAlertId('AC002-2'),
            asset_id: SHARED_LOCK_DEVICE_ID,
          }),
          createAlertInput({
            id: uniqueAlertId('AC002-3'),
            asset_id: SHARED_LOCK_DEVICE_ID,
          }),
        ];
        const message = createMessage(alerts);

        await service.handleAlertCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as unknown[];
        expect(payload).toHaveLength(3);
      });

      it('SP-SL-AC-003: should set category4S=lock-key for all created alerts', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC003'),
          asset_id: SHARED_LOCK_DEVICE_ID,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertLockKeyCategory(payload[0].category4S as string);
      });

      it('SP-SL-AC-004: should encode deviceSn as LK.{asset_id}', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC004'),
          asset_id: SHARED_LOCK_DEVICE_ID,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertLockKeyDeviceSn(
          payload[0].deviceSn as string,
          SHARED_LOCK_DEVICE_ID,
        );
      });

      it('SP-SL-AC-005: should output pushAt in ISO 8601 with timezone', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC005'),
          datetime: new Date('2025-01-15T10:30:00Z'),
          asset_id: SHARED_LOCK_DEVICE_ID,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertIso8601(payload[0].pushAt, 'pushAt');
      });

      it('SP-SL-AC-006: should output alertProperties.alertTime in ISO 8601', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC006'),
          datetime: new Date('2025-01-15T10:30:00Z'),
          asset_id: SHARED_LOCK_DEVICE_ID,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        assertIso8601(ap.alertTime, 'alertTime');
      });

      it('SP-SL-AC-007: should set alertLevel within allowed range (0..2)', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC007'),
          asset_id: SHARED_LOCK_DEVICE_ID,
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

      it('SP-SL-AC-008: should set alertStatus within allowed range (0..2)', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC008'),
          asset_id: SHARED_LOCK_DEVICE_ID,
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
    });

    describe('alertType Mapping (Appendix E lock-key)', () => {
      it.each(ALERT_TYPE_CASES.map((c, i) => ({ ...c, idx: i })))(
        'SP-SL-AC-0$# should map alarm_type=$alarm_type to alertType=$expected ($description)',
        async ({ alarm_type, expected, idx }) => {
          const alert = createAlertInput({
            id: uniqueAlertId(`AC-type-${idx}`),
            asset_id: SHARED_LOCK_DEVICE_ID,
            alarm_type: alarm_type as number | null,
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

    describe('alertMessage Localization', () => {
      it('SP-SL-AC-030: should include alertMessage locales en-HK/zh-HK/zh-CN', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC030'),
          asset_id: SHARED_LOCK_DEVICE_ID,
          alarm_type: 45,
        }); // LOW_BATTERY
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        assertAlertMessageLocales(ap.alertMessage);
      });

      it('SP-SL-AC-031: should default alertMessage to Others/其他 when alarm_type is unknown', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC031'),
          asset_id: SHARED_LOCK_DEVICE_ID,
          alarm_type: 999,
        }); // Unknown type
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        const msg = ap.alertMessage as Record<string, string>;
        expect(msg['en-HK']).toBe('Others');
        expect(msg['zh-HK']).toBe('其他');
        expect(msg['zh-CN']).toBe('其他');
      });
    });

    describe('additionalProperties Mapping', () => {
      it('SP-SL-AC-040: should map optional SmartLockAlertEvent fields into additionalProperties when provided', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC040'),
          asset_id: SHARED_LOCK_DEVICE_ID,
          gateway_id: 'gateway-123',
          longitude: 114.1694,
          latitude: 22.3193,
          speed: 10,
          mileage: 500,
          cells: 'cell-data',
          describe: 'Alert description',
          file_index: 'file-001',
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].additionalProperties as Record<string, unknown>;
        expect(ap.gatewayId).toBe('gateway-123');
        expect(ap.longitude).toBe(114.1694);
        expect(ap.latitude).toBe(22.3193);
        expect(ap.speed).toBe(10);
        expect(ap.mileage).toBe(500);
        expect(ap.cells).toBe('cell-data');
        expect(ap.description).toBe('Alert description');
        expect(ap.fileIndex).toBe('file-001');
      });

      it('SP-SL-AC-041: should not coerce missing optional fields in additionalProperties', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC041'),
          asset_id: SHARED_LOCK_DEVICE_ID,
          gateway_id: null,
          longitude: null,
          latitude: null,
          speed: null,
          mileage: null,
          cells: null,
          describe: null,
          file_index: null,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].additionalProperties as Record<string, unknown>;
        // Null values should be preserved as null, not coerced
        expect(ap.gatewayId).toBeNull();
        expect(ap.longitude).toBeNull();
        expect(ap.latitude).toBeNull();
      });
    });

    describe('Site Mapping', () => {
      it('should use siteId from mapping when company mapping exists', async () => {
        mockCompanyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue(
          {
            XPC: { siteId: 'MAPPED_SITE', cicSiteId: 2001 },
          },
        );
        const alert = createAlertInput({
          id: uniqueAlertId('AC-site-1'),
          asset_id: SHARED_LOCK_DEVICE_ID,
          company_code: 'XPC',
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload[0].siteId).toBe('MAPPED_SITE');
        expect(payload[0].cicSiteId).toBe(2001);
      });

      it('should fall back to company_code when no mapping exists', async () => {
        mockCompanyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue(
          EMPTY_SITE_MAPPING,
        );
        const alert = createAlertInput({
          id: uniqueAlertId('AC-site-2'),
          asset_id: SHARED_LOCK_DEVICE_ID,
          company_code: 'UNKNOWN_SITE',
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload[0].siteId).toBe('UNKNOWN_SITE');
        expect(payload[0].cicSiteId).toBeUndefined();
      });
    });

    describe('Edge Cases', () => {
      it('SP-SL-AC-050: should no-op and not call CMP when the input array is empty', async () => {
        const message = createMessage([]);

        await service.handleAlertCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-SL-AC-051: should not call CMP when the input JSON is invalid (handler catches)', async () => {
        const message = createInvalidJsonMessage();

        await service.handleAlertCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-SL-AC-052: should not call CMP when asset_id is empty (mapper error, handler catches)', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC052'),
          asset_id: '',
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        // encodeDeviceSn throws BadRequestException when deviceSn is empty
        // The handler catches this error and does not call CMP
        expect(realCallApi).not.toHaveBeenCalled();
      });
    });
  });

  // ===========================================================================
  // handleAlertUpdate (Alert-002)
  // ===========================================================================

  describe('handleAlertUpdate (Alert-002)', () => {
    it('SP-SL-AU-000: should complete successfully when CMP returns 200 status (success response)', async () => {
      const deviceId = `device-AU000-${testRunId}`;
      const alertId = uniqueAlertId('AU000');

      // Step 1: Create a device first (alerts are associated with devices)
      const device = createDeviceInput({ id: deviceId });
      const deviceMessage = createMessage([device]);
      await expect(
        service.handleDeviceCreate(deviceMessage),
      ).resolves.toBeUndefined();
      expect(realCallApi).toHaveBeenCalledTimes(1);
      expect(lastCmpResponse).not.toBeNull();
      expect(lastCmpResponse!.status).toBe(200);
      {
        const responseData = lastCmpResponse!.data as {
          code?: number;
          msg?: string;
        };
        expect(responseData.code).toBe(CicResponseCode.SUCCESS);
      }

      // Clear mock for next step
      realCallApi.mockClear();
      lastCmpResponse = null;

      // Step 2: Create an alert for that device
      const alert = createAlertInput({ id: alertId, asset_id: deviceId });
      const createAlertMessage = createMessage([alert]);
      await expect(
        service.handleAlertCreate(createAlertMessage),
      ).resolves.toBeUndefined();
      expect(realCallApi).toHaveBeenCalledTimes(1);
      expect(lastCmpResponse).not.toBeNull();
      expect(lastCmpResponse!.status).toBe(200);
      {
        const responseData = lastCmpResponse!.data as {
          code?: number;
          msg?: string;
        };
        expect(responseData.code).toBe(CicResponseCode.SUCCESS);
      }

      // Clear mock to track only the update call
      realCallApi.mockClear();
      lastCmpResponse = null;

      // Step 3: Update the alert
      const updateAlertMessage = createMessage([alert]);
      await expect(
        service.handleAlertUpdate(updateAlertMessage),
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

    it('SP-SL-AU-001: should call CMP Alert-002 (PATCH /api/v1/alerts/{alertId}) when one valid alert update event is received', async () => {
      const alertId = uniqueAlertId('AU001');
      const alert = createAlertInput({ id: alertId });
      const message = createMessage([alert]);

      await service.handleAlertUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(1);
      expect(realCallApi).toHaveBeenCalledWith(
        `/api/v1/alerts/${alertId}`,
        'PATCH',
        expect.any(Object),
      );
    });

    it('SP-SL-AU-002: should call CMP once per alertId when multiple alert update events are received', async () => {
      const alertId1 = uniqueAlertId('AU002-1');
      const alertId2 = uniqueAlertId('AU002-2');
      const alertId3 = uniqueAlertId('AU002-3');
      const alerts = [
        createAlertInput({ id: alertId1 }),
        createAlertInput({ id: alertId2 }),
        createAlertInput({ id: alertId3 }),
      ];
      const message = createMessage(alerts);

      await service.handleAlertUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(3);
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
      expect(realCallApi).toHaveBeenNthCalledWith(
        3,
        `/api/v1/alerts/${alertId3}`,
        'PATCH',
        expect.any(Object),
      );
    });

    it('SP-SL-AU-003: should send a CIC Appendix E-compliant payload when updating an alert', async () => {
      const alert = createAlertInput({
        id: uniqueAlertId('AU003'),
        alarm_type: 45,
      });
      const message = createMessage([alert]);

      await service.handleAlertUpdate(message);

      const payload = realCallApi.mock.calls[0][2] as Record<string, unknown>;
      assertAlertPayloadStructure(payload);
    });

    it('SP-SL-AU-010: should no-op and not call CMP when the input array is empty', async () => {
      const message = createMessage([]);

      await service.handleAlertUpdate(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });

    it('SP-SL-AU-011: should skip CMP PATCH when alert id is missing or empty', async () => {
      const alert = createAlertInput({ id: '' });
      const message = createMessage([alert]);

      await service.handleAlertUpdate(message);

      // When alertId is empty, the PATCH should be skipped
      expect(realCallApi).not.toHaveBeenCalled();
    });
  });
});
