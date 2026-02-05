/**
 * MEWP Push Service - Alert E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Alert-001/002
 * Category: mewp (Appendix E)
 *
 * Tests handleAlertCreate, handleAlertUpdate handlers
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
  createAlertInput,
  createDeviceInput,
  createMessage,
  createInvalidJsonMessage,
  assertAlertPayloadStructure,
  assertMewpCategory,
  assertMewpDeviceSn,
  assertValidAlertLevel,
  assertValidAlertStatus,
  assertValidAlertType,
  assertAlertMessageLocales,
  assertIso8601,
  ALERT_TYPE_CASES,
  DEFAULT_SITE_MAPPING,
  EMPTY_SITE_MAPPING,
} from './fixtures/mewp-push.fixtures';
import MewpDevice from '../../src/modules/mewp/entities/mewp-device.entity';
import { MewpAlertType } from '../../src/modules/mewp/enums/mewp-alert-type.enum';
import { MewpAlertLevel } from '../../src/modules/mewp/enums/mewp-alert-level.enum';
import { MewpAlertStatus } from '../../src/modules/mewp/enums/mewp-alert-status.enum';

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

describe('MEWP Push Service - Alerts (E2E)', () => {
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

  // Mock repository for MewpAlertMapper
  const mockMewpDeviceRepository = {
    findAll: jest.fn().mockResolvedValue([]),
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

    // Setup mock device repository to return device for alerts
    mockMewpDeviceRepository.findAll = jest
      .fn()
      .mockImplementation(async (options: { where: { id: string[] } }) => {
        const deviceIds = options.where.id;
        return deviceIds.map((id: string) =>
          createDeviceInput({
            id,
            device_id: `device-${id}`,
            company_code: 'XPC',
          }),
        );
      });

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
          useValue: mockMewpDeviceRepository,
        },
      ],
    }).compile();

    service = module.get<MewpPushService>(MewpPushService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ===========================================================================
  // handleAlertCreate (Alert-001)
  // ===========================================================================

  describe('handleAlertCreate (Alert-001)', () => {
    describe('CMP API Contract', () => {
      it('SP-M-AC-000: should complete successfully when CMP returns 200 status (success response)', async () => {
        const device = createDeviceInput({
          id: 'mewp-device-001',
          device_id: 'device-001',
          company_code: 'XPC',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC000'),
          mewp_id: device.id,
          device_id: device.device_id,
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

      it('SP-M-AC-001: should call CMP Alert-001 (POST /api/v1/alerts) with an array body when one valid alert event is received', async () => {
        const device = createDeviceInput({
          id: 'mewp-device-001',
          device_id: 'device-001',
          company_code: 'XPC',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC001'),
          mewp_id: device.id,
          device_id: device.device_id,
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

      it('SP-M-AC-002: should call CMP once with an array body when multiple valid alert events are received', async () => {
        const device1 = createDeviceInput({
          id: 'mewp-device-001',
          device_id: 'device-001',
        });
        const device2 = createDeviceInput({
          id: 'mewp-device-002',
          device_id: 'device-002',
        });
        const device3 = createDeviceInput({
          id: 'mewp-device-003',
          device_id: 'device-003',
        });
        const alerts = [
          createAlertInput({
            id: uniqueAlertId('AC002-1'),
            mewp_id: device1.id,
            device_id: device1.device_id,
          }),
          createAlertInput({
            id: uniqueAlertId('AC002-2'),
            mewp_id: device2.id,
            device_id: device2.device_id,
          }),
          createAlertInput({
            id: uniqueAlertId('AC002-3'),
            mewp_id: device3.id,
            device_id: device3.device_id,
          }),
        ];
        const message = createMessage(alerts);

        await service.handleAlertCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as unknown[];
        expect(payload).toHaveLength(3);
      });

      it('SP-M-AC-003: should set category4S=mewp for all created alerts', async () => {
        const device = createDeviceInput({
          id: 'mewp-device-001',
          device_id: 'device-001',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC003'),
          mewp_id: device.id,
          device_id: device.device_id,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertMewpCategory(payload[0].category4S as string);
      });

      it('SP-M-AC-004: should encode deviceSn as MW.{device_id}', async () => {
        const device = createDeviceInput({
          id: 'mewp-device-001',
          device_id: 'my-mewp-device',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC004'),
          mewp_id: device.id,
          device_id: device.device_id,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertMewpDeviceSn(payload[0].deviceSn as string, 'my-mewp-device');
      });

      it('SP-M-AC-005: should output pushAt in ISO 8601 with timezone', async () => {
        const device = createDeviceInput({
          id: 'mewp-device-001',
          device_id: 'device-001',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC005'),
          mewp_id: device.id,
          device_id: device.device_id,
          timestamp: new Date('2025-01-15T10:30:00Z'),
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertIso8601(payload[0].pushAt, 'pushAt');
      });

      it('SP-M-AC-006: should output alertProperties.alertTime in ISO 8601', async () => {
        const device = createDeviceInput({
          id: 'mewp-device-001',
          device_id: 'device-001',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC006'),
          mewp_id: device.id,
          device_id: device.device_id,
          timestamp: new Date('2025-01-15T10:30:00Z'),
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

      it('SP-M-AC-007: should set alertLevel within allowed range (0..2)', async () => {
        const device = createDeviceInput({
          id: 'mewp-device-001',
          device_id: 'device-001',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC007'),
          mewp_id: device.id,
          device_id: device.device_id,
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

      it('SP-M-AC-008: should set alertStatus within allowed range (0..2)', async () => {
        const device = createDeviceInput({
          id: 'mewp-device-001',
          device_id: 'device-001',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC008'),
          mewp_id: device.id,
          device_id: device.device_id,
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

    describe('alertType Mapping (Appendix E)', () => {
      it.each(ALERT_TYPE_CASES)(
        'SP-M-AC-0$# should map alert type to $type for $description',
        async ({ type }) => {
          const device = createDeviceInput({
            id: 'mewp-device-001',
            device_id: 'device-001',
          });
          const alert = createAlertInput({
            id: uniqueAlertId('AC010'),
            mewp_id: device.id,
            device_id: device.device_id,
            type,
          });
          const message = createMessage([alert]);

          await service.handleAlertCreate(message);

          const payload = realCallApi.mock.calls[0][2] as Record<
            string,
            unknown
          >[];
          const ap = payload[0].alertProperties as Record<string, unknown>;
          expect(ap.alertType).toBe(type);
          assertValidAlertType(ap.alertType as string);
        },
      );
    });

    describe('alertLevel Mapping (Appendix E)', () => {
      it('SP-M-AC-020: should map level=NOTIFICATION (0) to alertLevel=0', async () => {
        const device = createDeviceInput({
          id: 'mewp-device-001',
          device_id: 'device-001',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC020'),
          mewp_id: device.id,
          device_id: device.device_id,
          level: MewpAlertLevel.NOTIFICATION,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        expect(ap.alertLevel).toBe(0);
      });

      it('SP-M-AC-021: should map level=MAJOR (1) to alertLevel=1', async () => {
        const device = createDeviceInput({
          id: 'mewp-device-001',
          device_id: 'device-001',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC021'),
          mewp_id: device.id,
          device_id: device.device_id,
          level: MewpAlertLevel.MAJOR,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        expect(ap.alertLevel).toBe(1);
      });

      it('SP-M-AC-022: should map level=CRITICAL (2) to alertLevel=2', async () => {
        const device = createDeviceInput({
          id: 'mewp-device-001',
          device_id: 'device-001',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC022'),
          mewp_id: device.id,
          device_id: device.device_id,
          level: MewpAlertLevel.CRITICAL,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        expect(ap.alertLevel).toBe(2);
      });
    });

    describe('alertStatus Mapping (Appendix E)', () => {
      it('SP-M-AC-030: should map status=UNPROCESSED (0) to alertStatus=0', async () => {
        const device = createDeviceInput({
          id: 'mewp-device-001',
          device_id: 'device-001',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC030'),
          mewp_id: device.id,
          device_id: device.device_id,
          status: MewpAlertStatus.UNPROCESSED,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        expect(ap.alertStatus).toBe(0);
      });

      it('SP-M-AC-031: should map status=PROCESSING (1) to alertStatus=1', async () => {
        const device = createDeviceInput({
          id: 'mewp-device-001',
          device_id: 'device-001',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC031'),
          mewp_id: device.id,
          device_id: device.device_id,
          status: MewpAlertStatus.PROCESSING,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        expect(ap.alertStatus).toBe(1);
      });

      it('SP-M-AC-032: should map status=PROCESSED (2) to alertStatus=2', async () => {
        const device = createDeviceInput({
          id: 'mewp-device-001',
          device_id: 'device-001',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC032'),
          mewp_id: device.id,
          device_id: device.device_id,
          status: MewpAlertStatus.PROCESSED,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        expect(ap.alertStatus).toBe(2);
      });
    });

    describe('alertMessage Mapping (Appendix E)', () => {
      it('SP-M-AC-040: should include alertMessage with required locales (en-HK, zh-HK, zh-CN)', async () => {
        const device = createDeviceInput({
          id: 'mewp-device-001',
          device_id: 'device-001',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC040'),
          mewp_id: device.id,
          device_id: device.device_id,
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

      it('SP-M-AC-041: should use message from alert table for en-HK, default zh-HK and zh-CN to "N/A"', async () => {
        const device = createDeviceInput({
          id: 'mewp-device-001',
          device_id: 'device-001',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC041'),
          mewp_id: device.id,
          device_id: device.device_id,
          message: 'Test alert message',
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        const alertMsg = ap.alertMessage as Record<string, string>;
        expect(alertMsg['en-HK']).toBe('Test alert message');
        expect(alertMsg['zh-HK']).toBe('N/A');
        expect(alertMsg['zh-CN']).toBe('N/A');
      });

      it('SP-M-AC-042: should default message to "N/A" when message is null or empty', async () => {
        const device = createDeviceInput({
          id: 'mewp-device-001',
          device_id: 'device-001',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC042'),
          mewp_id: device.id,
          device_id: device.device_id,
          message: null,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        const alertMsg = ap.alertMessage as Record<string, string>;
        expect(alertMsg['en-HK']).toBe('N/A');
        expect(alertMsg['zh-HK']).toBe('N/A');
        expect(alertMsg['zh-CN']).toBe('N/A');
      });
    });

    describe('notifyRecipient Mapping (Appendix E)', () => {
      it('SP-M-AC-050: should map notify_recipient_name and notify_recipient_phone to additionalProperties.notifyRecipient', async () => {
        const device = createDeviceInput({
          id: 'mewp-device-001',
          device_id: 'device-001',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC050'),
          mewp_id: device.id,
          device_id: device.device_id,
          notify_recipient_name: 'John Doe',
          notify_recipient_phone: '+85212345678',
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].additionalProperties as Record<string, unknown>;
        const notifyRecipient = ap.notifyRecipient as Record<string, string>;
        expect(notifyRecipient.name).toBe('John Doe');
        expect(notifyRecipient.phone).toBe('+85212345678');
      });

      it('SP-M-AC-051: should default notifyRecipient to "N/A" when fields are null or empty', async () => {
        const device = createDeviceInput({
          id: 'mewp-device-001',
          device_id: 'device-001',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC051'),
          mewp_id: device.id,
          device_id: device.device_id,
          notify_recipient_name: null,
          notify_recipient_phone: null,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].additionalProperties as Record<string, unknown>;
        const notifyRecipient = ap.notifyRecipient as Record<string, string>;
        expect(notifyRecipient.name).toBe('N/A');
        expect(notifyRecipient.phone).toBe('N/A');
      });
    });

    describe('Site Mapping', () => {
      it('SP-M-AC-060: should use siteId from mapping when company mapping exists', async () => {
        mockCompanyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue(
          {
            XPC: { siteId: 'MAPPED_SITE', cicSiteId: 2001 },
          },
        );
        const device = createDeviceInput({
          id: 'mewp-device-001',
          device_id: 'device-001',
          company_code: 'XPC',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC060'),
          mewp_id: device.id,
          device_id: device.device_id,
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

      it('SP-M-AC-061: should fall back to company_code when no mapping exists', async () => {
        mockCompanyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue(
          EMPTY_SITE_MAPPING,
        );
        const device = createDeviceInput({
          id: 'mewp-device-001',
          device_id: 'device-001',
          company_code: 'UNKNOWN_SITE',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC061'),
          mewp_id: device.id,
          device_id: device.device_id,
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
      it('SP-M-AC-080: should no-op and not call CMP when the input array is empty', async () => {
        const message = createMessage([]);

        await service.handleAlertCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-M-AC-081: should not call CMP when the input JSON is invalid (handler catches)', async () => {
        const message = createInvalidJsonMessage();

        await expect(service.handleAlertCreate(message)).rejects.toThrow();

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-M-AC-082: should filter out alerts when device is not found', async () => {
        mockMewpDeviceRepository.findAll.mockResolvedValue([]);
        const alert = createAlertInput({
          id: uniqueAlertId('AC082'),
          mewp_id: 'non-existent-device',
          device_id: 'device-001',
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        // Should not call CMP if no valid alerts after filtering
        expect(realCallApi).not.toHaveBeenCalled();
      });
    });
  });

  // ===========================================================================
  // handleAlertUpdate (Alert-002)
  // ===========================================================================

  describe('handleAlertUpdate (Alert-002)', () => {
    it('SP-M-AU-000: should complete successfully when CMP returns 200 status (success response)', async () => {
      const device = createDeviceInput({
        id: 'mewp-device-001',
        device_id: 'device-001',
      });
      const alert = createAlertInput({
        id: uniqueAlertId('AU000'),
        mewp_id: device.id,
        device_id: device.device_id,
      });

      // Step 1: Create alert first so it exists in CMP
      const alertCreateMessage = createMessage([alert]);
      await expect(
        service.handleAlertCreate(alertCreateMessage),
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

      // Step 2: Update the alert
      const updateMessage = createMessage([alert]);
      await expect(
        service.handleAlertUpdate(updateMessage),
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

    it('SP-M-AU-001: should call CMP Alert-002 (PATCH /api/v1/alerts/{alertId}) when one valid alert update is received', async () => {
      const alertId = uniqueAlertId('AU001');
      const device = createDeviceInput({
        id: 'mewp-device-001',
        device_id: 'device-001',
      });
      const alert = createAlertInput({
        id: alertId,
        mewp_id: device.id,
        device_id: device.device_id,
      });
      const message = createMessage([alert]);

      await service.handleAlertUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(1);
      expect(realCallApi).toHaveBeenCalledWith(
        `/api/v1/alerts/${alertId}`,
        'PATCH',
        expect.any(Object),
      );
    });

    it('SP-M-AU-002: should call CMP once per alert when multiple alert updates are received', async () => {
      const device1 = createDeviceInput({
        id: 'mewp-device-001',
        device_id: 'device-001',
      });
      const device2 = createDeviceInput({
        id: 'mewp-device-002',
        device_id: 'device-002',
      });
      const device3 = createDeviceInput({
        id: 'mewp-device-003',
        device_id: 'device-003',
      });
      const alerts = [
        createAlertInput({
          id: uniqueAlertId('AU002-1'),
          mewp_id: device1.id,
          device_id: device1.device_id,
        }),
        createAlertInput({
          id: uniqueAlertId('AU002-2'),
          mewp_id: device2.id,
          device_id: device2.device_id,
        }),
        createAlertInput({
          id: uniqueAlertId('AU002-3'),
          mewp_id: device3.id,
          device_id: device3.device_id,
        }),
      ];
      const message = createMessage(alerts);

      await service.handleAlertUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(3);
    });

    it('SP-M-AU-010: should no-op and not call CMP when the input array is empty', async () => {
      const message = createMessage([]);

      await service.handleAlertUpdate(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });
  });
});
