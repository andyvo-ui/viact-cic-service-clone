/**
 * Digitalised Tracking System Push Service - Alert E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Alert-001/002
 * Category: digitalised-tracking-system (Appendix E p.176-177)
 *
 * Tests handleAlertCreate, handleAlertUpdate handlers
 * with real CMP API calls to verify CIC payload contract and HTTP 200 response.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/sequelize';
import { DigitalizedTrackingPushService } from '../../src/modules/digitalized-tracking-system/services/digitalized-tracking-push.service';
import { PlantToolSoftwareMapper } from '../../src/modules/digitalized-tracking-system/mappers/plant-tool-software.mapper';
import { PlantToolAlertMapper } from '../../src/modules/digitalized-tracking-system/mappers/plant-tool-alert.mapper';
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
  createSoftwareInput,
  createMessage,
  createInvalidJsonMessage,
  assertAlertPayloadStructure,
  assertDigitalisedTrackingCategory,
  assertValidAlertLevel,
  assertValidAlertStatus,
  assertValidAlertType,
  assertAlertMessageLocales,
  assertIso8601,
  ALERT_TYPE_CASES,
  DEFAULT_SITE_MAPPING,
  EMPTY_SITE_MAPPING,
} from './fixtures/digitalised-tracking-system-push.fixtures';
import { ObjectMapping } from '../../src/modules/objects-mapping/models/object_mapping.model';
import InventoryCertificate from '../../src/modules/digitalized-tracking-system/entities/inventory-certificate.entity';
import Inventory from '../../src/modules/digitalized-tracking-system/entities/inventory.entity';
import { InventoryAlertType } from '../../src/modules/digitalized-tracking-system/entities/inventory-alert.entity';
import { INVENTORY_STATUS } from '../../src/modules/digitalized-tracking-system/entities/inventory.entity';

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

describe('Digitalised Tracking System Push Service - Alerts (E2E)', () => {
  let service: DigitalizedTrackingPushService;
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
      if (key === 'rabbitmq.routingKey.digitalizedTrackingSystem') {
        return {
          softwareCreate: 'software.create',
          softwareUpdate: 'software.update',
          softwareDelete: 'software.delete',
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

  // Mock repositories for PlantToolSoftwareMapper
  const mockObjectMappingRepository = {
    findAll: jest.fn().mockResolvedValue([]),
  };

  const mockInventoryCertificateRepository = {
    findAll: jest.fn().mockResolvedValue([]),
  };

  // Mock repository for PlantToolAlertMapper
  const mockInventoryRepository = {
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

    // Setup mock inventory repository to return inventory for alerts
    mockInventoryRepository.findAll = jest
      .fn()
      .mockImplementation(async (options: { where: { id: string[] } }) => {
        const inventoryIds = options.where.id;
        return inventoryIds.map((id: string) =>
          createSoftwareInput({
            id,
            equipmentId: `equipment-${id}`,
            company_code: 'XPC',
            status: INVENTORY_STATUS.CHECKING_REQUIRED,
          }),
        );
      });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DigitalizedTrackingPushService,
        PlantToolSoftwareMapper,
        PlantToolAlertMapper,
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
          provide: getModelToken(ObjectMapping),
          useValue: mockObjectMappingRepository,
        },
        {
          provide: getModelToken(InventoryCertificate),
          useValue: mockInventoryCertificateRepository,
        },
        {
          provide: getModelToken(Inventory),
          useValue: mockInventoryRepository,
        },
      ],
    }).compile();

    service = module.get<DigitalizedTrackingPushService>(
      DigitalizedTrackingPushService,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ===========================================================================
  // handleAlertCreate (Alert-001)
  // ===========================================================================

  describe('handleAlertCreate (Alert-001)', () => {
    describe('CMP API Contract', () => {
      it('SP-DTS-AC-000: should complete successfully when CMP returns 200 status (success response)', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC000'),
          inventoryId: 'inventory-001',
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

      it('SP-DTS-AC-001: should call CMP Alert-001 (POST /api/v1/alerts) with an array body when one valid alert event is received', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC001'),
          inventoryId: 'inventory-001',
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

      it('SP-DTS-AC-002: should call CMP once with an array body when multiple valid alert events are received', async () => {
        const alerts = [
          createAlertInput({
            id: uniqueAlertId('AC002-1'),
            inventoryId: 'inventory-001',
          }),
          createAlertInput({
            id: uniqueAlertId('AC002-2'),
            inventoryId: 'inventory-002',
          }),
          createAlertInput({
            id: uniqueAlertId('AC002-3'),
            inventoryId: 'inventory-003',
          }),
        ];
        const message = createMessage(alerts);

        await service.handleAlertCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as unknown[];
        expect(payload).toHaveLength(3);
      });

      it('SP-DTS-AC-003: should set category4S=digitalised-tracking-system for all created alerts', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC003'),
          inventoryId: 'inventory-001',
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertDigitalisedTrackingCategory(payload[0].category4S as string);
      });

      it('SP-DTS-AC-004: should use equipmentId as deviceSn', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC004'),
          inventoryId: 'inventory-001',
          equipmentId: 'my-equipment-123',
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload[0].deviceSn).toBe('my-equipment-123');
      });

      it('SP-DTS-AC-005: should output pushAt in ISO 8601 with timezone', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC005'),
          inventoryId: 'inventory-001',
          created_at: new Date('2025-01-15T10:30:00Z'),
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertIso8601(payload[0].pushAt, 'pushAt');
      });

      it('SP-DTS-AC-006: should output alertProperties.alertTime in ISO 8601', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC006'),
          inventoryId: 'inventory-001',
          created_at: new Date('2025-01-15T10:30:00Z'),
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

      it('SP-DTS-AC-007: should set alertLevel within allowed range (0..2)', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC007'),
          inventoryId: 'inventory-001',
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

      it('SP-DTS-AC-008: should set alertStatus within allowed range (0..2)', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC008'),
          inventoryId: 'inventory-001',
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
        'SP-DTS-AC-0$# should map alert type to $expected for $description',
        async ({ alert_type, cert_to, status, expected }) => {
          // For "check-reminders" test case, ensure:
          // 1. cert_to is in the future (not expired)
          // 2. last_maintenance_date is recent (< 90 days) to avoid Check 2
          // 3. status is not EXPIRED to avoid Check 3
          const now = new Date();
          const futureCertTo =
            expected === 'check-reminders'
              ? new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000) // 1 year in future
              : cert_to;
          const lastMaintenanceDate =
            expected === 'check-reminders'
              ? new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000) // 30 days ago
              : undefined; // Use default for other cases

          const inventory = createSoftwareInput({
            id: 'inventory-001',
            equipmentId: 'equipment-001',
            cert_to: futureCertTo,
            status,
            last_maintenance_date: lastMaintenanceDate,
          });
          mockInventoryRepository.findAll.mockResolvedValue([inventory]);

          const alert = createAlertInput({
            id: uniqueAlertId('AC010'),
            inventoryId: 'inventory-001',
            alert_type,
            cert_to: futureCertTo,
          });
          const message = createMessage([alert]);

          await service.handleAlertCreate(message);

          const payload = realCallApi.mock.calls[0][2] as Record<
            string,
            unknown
          >[];
          const ap = payload[0].alertProperties as Record<string, unknown>;
          expect(ap.alertType).toBe(expected);
          assertValidAlertType(ap.alertType as string);
        },
      );
    });

    describe('alertMessage Mapping (Appendix E)', () => {
      it('SP-DTS-AC-020: should include alertMessage with required locales (en-HK, zh-HK, zh-CN)', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC020'),
          inventoryId: 'inventory-001',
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

      it('SP-DTS-AC-021: should use message from alert table when provided (single language)', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC021'),
          inventoryId: 'inventory-001',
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

      it('SP-DTS-AC-022: should parse JSON message when message is JSON string', async () => {
        const alert = createAlertInput({
          id: uniqueAlertId('AC022'),
          inventoryId: 'inventory-001',
          message: JSON.stringify({
            'en-HK': 'English message',
            'zh-HK': '繁體中文訊息',
            'zh-CN': '简体中文消息',
          }),
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        const alertMsg = ap.alertMessage as Record<string, string>;
        expect(alertMsg['en-HK']).toBe('English message');
        expect(alertMsg['zh-HK']).toBe('繁體中文訊息');
        expect(alertMsg['zh-CN']).toBe('简体中文消息');
      });
    });

    describe('Site Mapping', () => {
      it('SP-DTS-AC-030: should use siteId from mapping when company mapping exists', async () => {
        mockCompanyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue(
          {
            XPC: { siteId: 'MAPPED_SITE', cicSiteId: 2001 },
          },
        );
        const alert = createAlertInput({
          id: uniqueAlertId('AC030'),
          inventoryId: 'inventory-001',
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

      it('SP-DTS-AC-031: should fall back to company_code when no mapping exists', async () => {
        mockCompanyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue(
          EMPTY_SITE_MAPPING,
        );
        const alert = createAlertInput({
          id: uniqueAlertId('AC031'),
          inventoryId: 'inventory-001',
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
      it('SP-DTS-AC-060: should no-op and not call CMP when the input array is empty', async () => {
        const message = createMessage([]);

        await service.handleAlertCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-DTS-AC-061: should not call CMP when the input JSON is invalid (handler catches)', async () => {
        const message = createInvalidJsonMessage();

        await expect(service.handleAlertCreate(message)).rejects.toThrow();

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-DTS-AC-062: should filter out alerts when inventory is not found', async () => {
        mockInventoryRepository.findAll.mockResolvedValue([]);
        const alert = createAlertInput({
          id: uniqueAlertId('AC062'),
          inventoryId: 'non-existent-inventory',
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
    it('SP-DTS-AU-000: should complete successfully when CMP returns 200 status (success response)', async () => {
      const alert = createAlertInput({
        id: uniqueAlertId('AU000'),
        inventoryId: 'inventory-001',
      });

      // Step 1: Create alert first so it exists in CMP
      const alertCreateMessage = createMessage([alert]);
      await expect(
        service.handleAlertCreate(alertCreateMessage),
      ).resolves.toBeUndefined();
      expect(realCallApi).toHaveBeenCalledTimes(1);
      expect(lastCmpResponse).not.toBeNull();
      expect(lastCmpResponse!.status).toBe(200);

      // Step 2: Update the alert
      realCallApi.mockClear();
      lastCmpResponse = null;
      const alertUpdateMessage = createMessage([alert]);
      await expect(
        service.handleAlertUpdate(alertUpdateMessage),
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

    it('SP-DTS-AU-001: should call CMP Alert-002 (PATCH /api/v1/alerts/{alertId}) when one valid alert update is received', async () => {
      const alertId = uniqueAlertId('AU001');
      const alert = createAlertInput({
        id: alertId,
        inventoryId: 'inventory-001',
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

    it('SP-DTS-AU-002: should call CMP once per alert when multiple alert updates are received', async () => {
      const alerts = [
        createAlertInput({
          id: uniqueAlertId('AU002-1'),
          inventoryId: 'inventory-001',
        }),
        createAlertInput({
          id: uniqueAlertId('AU002-2'),
          inventoryId: 'inventory-002',
        }),
        createAlertInput({
          id: uniqueAlertId('AU002-3'),
          inventoryId: 'inventory-003',
        }),
      ];
      const message = createMessage(alerts);

      await service.handleAlertUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(3);
    });

    it('SP-DTS-AU-010: should no-op and not call CMP when the input array is empty', async () => {
      const message = createMessage([]);

      await service.handleAlertUpdate(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });
  });
});
