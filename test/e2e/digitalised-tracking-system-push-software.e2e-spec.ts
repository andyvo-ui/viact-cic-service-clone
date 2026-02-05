/**
 * Digitalised Tracking System Push Service - Software E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Software-001/002/003
 * Category: digitalised-tracking-system (Appendix C p.118-121)
 *
 * Tests handleSoftwareCreate, handleSoftwareUpdate, handleSoftwareDelete handlers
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
import { ObjectMapping } from '../../src/modules/objects-mapping/models/object_mapping.model';
import InventoryCertificate from '../../src/modules/digitalized-tracking-system/entities/inventory-certificate.entity';
import Inventory from '../../src/modules/digitalized-tracking-system/entities/inventory.entity';
import {
  callCmpApi,
  CicResponseCode,
  getCmpAccessToken,
} from './helpers/cmp-auth.helper';
import {
  createSoftwareInput,
  createMessage,
  createInvalidJsonMessage,
  assertSoftwarePayloadStructure,
  assertDigitalisedTrackingCategory,
  assertValidDeviceStatus,
  assertValidCheckStatus,
  assertValidVoltage,
  assertValidCertificateStatus,
  assertIso8601,
  DEFAULT_SITE_MAPPING,
  EMPTY_SITE_MAPPING,
} from './fixtures/digitalised-tracking-system-push.fixtures';
import { INVENTORY_STATUS } from '../../src/modules/digitalized-tracking-system/entities/inventory.entity';

// Generate unique ID with test case prefix and timestamp to avoid CMP duplicate ID errors
let suiteToken: string;
let testRunId: string;
beforeAll(async () => {
  suiteToken = await getCmpAccessToken();
  testRunId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
});

function uniqueEquipmentId(testCase: string): string {
  return `equipment-${testCase}-${testRunId}`;
}

describe('Digitalised Tracking System Push Service - Software (E2E)', () => {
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
  // handleSoftwareCreate (Software-001)
  // ===========================================================================

  describe('handleSoftwareCreate (Software-001)', () => {
    describe('CMP API Contract', () => {
      it('SP-DTS-SC-000: should complete successfully when CMP returns 200 status (success response)', async () => {
        const inventory = createSoftwareInput({
          equipmentId: uniqueEquipmentId('SC000'),
          company_code: 'XPC',
        });
        const message = createMessage([inventory]);

        // Handler should complete without throwing when CMP returns success
        await expect(
          service.handleSoftwareCreate(message),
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

      it('SP-DTS-SC-001: should call CMP Software-001 (POST /api/v1/software/{category4S}) when one valid software is received and site mapping exists', async () => {
        const inventory = createSoftwareInput({
          equipmentId: uniqueEquipmentId('SC001'),
          company_code: 'XPC',
        });
        const message = createMessage([inventory]);

        await service.handleSoftwareCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        expect(realCallApi).toHaveBeenCalledWith(
          '/api/v1/software/digitalised-tracking-system',
          'POST',
          expect.any(Array),
        );

        const payload = realCallApi.mock.calls[0][2] as unknown[];
        expect(payload).toHaveLength(1);
        assertSoftwarePayloadStructure(payload[0] as Record<string, unknown>);
      });

      it('SP-DTS-SC-002: should fall back siteId=company_code and omit cicSiteId when no site mapping exists', async () => {
        mockCompanyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue(
          EMPTY_SITE_MAPPING,
        );
        const inventory = createSoftwareInput({
          equipmentId: uniqueEquipmentId('SC002'),
          company_code: 'UNKNOWN_SITE',
        });
        const message = createMessage([inventory]);

        await service.handleSoftwareCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload[0].siteId).toBe('UNKNOWN_SITE');
        expect(payload[0].cicSiteId).toBeUndefined();
      });

      it('SP-DTS-SC-003: should send one CMP POST with an array body when multiple software items are received', async () => {
        const inventories = [
          createSoftwareInput({ equipmentId: uniqueEquipmentId('SC003-1') }),
          createSoftwareInput({ equipmentId: uniqueEquipmentId('SC003-2') }),
          createSoftwareInput({ equipmentId: uniqueEquipmentId('SC003-3') }),
        ];
        const message = createMessage(inventories);

        await service.handleSoftwareCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as unknown[];
        expect(payload).toHaveLength(3);
      });

      it('SP-DTS-SC-004: should set category4S=digitalised-tracking-system for all created software', async () => {
        const inventory = createSoftwareInput();
        const message = createMessage([inventory]);

        await service.handleSoftwareCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertDigitalisedTrackingCategory(payload[0].category4S as string);
      });
    });

    describe('plantToolProperties Mapping (Appendix C)', () => {
      it('SP-DTS-SC-010: should map equipmentId to plantToolProperties.machineId', async () => {
        const inventory = createSoftwareInput({
          equipmentId: 'my-equipment-123',
        });
        const message = createMessage([inventory]);

        await service.handleSoftwareCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ptp = payload[0].plantToolProperties as Record<string, unknown>;
        expect(ptp.machineId).toBe('my-equipment-123');
      });

      it('SP-DTS-SC-011: should map equipmentId to plantToolProperties.deviceSn', async () => {
        const inventory = createSoftwareInput({
          equipmentId: 'my-equipment-123',
        });
        const message = createMessage([inventory]);

        await service.handleSoftwareCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ptp = payload[0].plantToolProperties as Record<string, unknown>;
        expect(ptp.deviceSn).toBe('my-equipment-123');
      });

      it('SP-DTS-SC-012: should map status to deviceStatus according to CIC docs (0=Inactive, 1=Active)', async () => {
        const inventory = createSoftwareInput({
          status: INVENTORY_STATUS.CHECKED,
        });
        const message = createMessage([inventory]);

        await service.handleSoftwareCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ptp = payload[0].plantToolProperties as Record<string, unknown>;
        const deviceStatus = ptp.deviceStatus as number;
        expect([0, 1]).toContain(deviceStatus);
        assertValidDeviceStatus(deviceStatus);
      });

      it('SP-DTS-SC-013: should map status to checkStatus according to CIC docs (0=Pending, 1=Passed, 2=Failed)', async () => {
        const inventory = createSoftwareInput({
          status: INVENTORY_STATUS.CHECKED,
        });
        const message = createMessage([inventory]);

        await service.handleSoftwareCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ptp = payload[0].plantToolProperties as Record<string, unknown>;
        const checkStatus = ptp.checkStatus as number;
        expect([0, 1, 2]).toContain(checkStatus);
        assertValidCheckStatus(checkStatus);
      });

      it('SP-DTS-SC-014: should map category to machineType and type according to CIC docs', async () => {
        const inventory = createSoftwareInput({ category: 'forklift' });
        const message = createMessage([inventory]);

        await service.handleSoftwareCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ptp = payload[0].plantToolProperties as Record<string, unknown>;
        expect(ptp.machineType).toBeDefined();
        expect(typeof ptp.machineType).toBe('number');
        expect(ptp.type).toBeDefined();
        expect(typeof ptp.type).toBe('number');
      });

      it('SP-DTS-SC-015: should output createTime in ISO 8601 format', async () => {
        const inventory = createSoftwareInput({
          created_at: new Date('2025-01-15T10:30:00Z'),
        });
        const message = createMessage([inventory]);

        await service.handleSoftwareCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ptp = payload[0].plantToolProperties as Record<string, unknown>;
        assertIso8601(ptp.createTime, 'createTime');
      });
    });

    describe('Certificate Fields (Appendix C)', () => {
      it('SP-DTS-SC-020: should map cert_from to certificateStartDate (YYYY-MM-DD format)', async () => {
        const inventory = createSoftwareInput({
          cert_from: new Date('2025-01-01T00:00:00Z'),
        });
        const message = createMessage([inventory]);

        await service.handleSoftwareCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ptp = payload[0].plantToolProperties as Record<string, unknown>;
        expect(ptp.certificateStartDate).toBe('2025-01-01');
      });

      it('SP-DTS-SC-021: should map cert_to to certificateEndDate (YYYY-MM-DD format)', async () => {
        const inventory = createSoftwareInput({
          cert_to: new Date('2025-12-31T23:59:59Z'),
        });
        const message = createMessage([inventory]);

        await service.handleSoftwareCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ptp = payload[0].plantToolProperties as Record<string, unknown>;
        expect(ptp.certificateEndDate).toBe('2025-12-31');
      });

      it('SP-DTS-SC-022: should calculate certificateStatus according to CIC docs (0-5)', async () => {
        const inventory = createSoftwareInput({
          cert_to: new Date('2025-12-31T23:59:59Z'),
        });
        const message = createMessage([inventory]);

        await service.handleSoftwareCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ptp = payload[0].plantToolProperties as Record<string, unknown>;
        const certificateStatus = ptp.certificateStatus as number;
        expect([0, 1, 2, 3, 4, 5]).toContain(certificateStatus);
        assertValidCertificateStatus(certificateStatus);
      });
    });

    describe('voltage Field (Appendix C)', () => {
      // According to CIC docs Appendix C p.119-120:
      // voltage is optional integer with enum values: 1, 2, 3, 4
      it('SP-DTS-SC-030: should return voltage according to CIC docs (1, 2, 3, or 4 only, not 0)', async () => {
        const inventory = createSoftwareInput();
        const message = createMessage([inventory]);

        await service.handleSoftwareCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ptp = payload[0].plantToolProperties as Record<string, unknown>;
        const voltage = ptp.voltage as number;

        // CIC docs requirement: voltage must be 1, 2, 3, or 4
        // Current code returns 0 (default) - this is a discrepancy
        if (voltage !== undefined && voltage !== null) {
          expect([1, 2, 3, 4]).toContain(voltage);
          assertValidVoltage(voltage);
        }
        // Note: If test fails, code is returning 0 which doesn't match CIC docs
      });
    });

    describe('Edge Cases', () => {
      it('SP-DTS-SC-060: should no-op and not call CMP when the input array is empty', async () => {
        const message = createMessage([]);

        await service.handleSoftwareCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-DTS-SC-061: should not call CMP when the input JSON is invalid (handler catches)', async () => {
        const message = createInvalidJsonMessage();

        await expect(service.handleSoftwareCreate(message)).rejects.toThrow();

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-DTS-SC-062: should not call CMP when company_code is null (validation error, handler catches)', async () => {
        const inventory = createSoftwareInput({ company_code: null });
        const message = createMessage([inventory]);

        await expect(service.handleSoftwareCreate(message)).rejects.toThrow();

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-DTS-SC-063: should not call CMP when company_code is empty string (validation error, handler catches)', async () => {
        const inventory = createSoftwareInput({ company_code: '' });
        const message = createMessage([inventory]);

        await expect(service.handleSoftwareCreate(message)).rejects.toThrow();

        expect(realCallApi).not.toHaveBeenCalled();
      });
    });
  });

  // ===========================================================================
  // handleSoftwareUpdate (Software-002)
  // ===========================================================================

  describe('handleSoftwareUpdate (Software-002)', () => {
    it('SP-DTS-SU-000: should complete successfully when CMP returns 200 status (success response)', async () => {
      const inventory = createSoftwareInput({
        equipmentId: uniqueEquipmentId('SU000'),
      });

      // Step 1: Create software first so it exists in CMP
      const softwareCreateMessage = createMessage([inventory]);
      await expect(
        service.handleSoftwareCreate(softwareCreateMessage),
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

      // Step 2: Update the software
      const softwareUpdateMessage = createMessage([inventory]);
      await expect(
        service.handleSoftwareUpdate(softwareUpdateMessage),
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

    it('SP-DTS-SU-001: should call CMP Software-002 (PATCH /api/v1/software/{category4S}/{id}) when one valid software update is received', async () => {
      const equipmentId = uniqueEquipmentId('SU001');
      const inventory = createSoftwareInput({ equipmentId });
      const message = createMessage([inventory]);

      await service.handleSoftwareUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(1);
      expect(realCallApi).toHaveBeenCalledWith(
        `/api/v1/software/digitalised-tracking-system/${equipmentId}`,
        'PATCH',
        expect.any(Object),
        undefined,
        'XPC',
      );
    });

    it('SP-DTS-SU-002: should call CMP once per software when multiple software updates are received', async () => {
      const inventories = [
        createSoftwareInput({ equipmentId: uniqueEquipmentId('SU002-1') }),
        createSoftwareInput({ equipmentId: uniqueEquipmentId('SU002-2') }),
        createSoftwareInput({ equipmentId: uniqueEquipmentId('SU002-3') }),
      ];
      const message = createMessage(inventories);

      await service.handleSoftwareUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(3);
    });

    it('SP-DTS-SU-010: should no-op and not call CMP when the input array is empty', async () => {
      const message = createMessage([]);

      await service.handleSoftwareUpdate(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // handleSoftwareDelete (Software-003)
  // ===========================================================================

  describe('handleSoftwareDelete (Software-003)', () => {
    it('SP-DTS-SD-000: should complete successfully when CMP returns 200 status (success response)', async () => {
      const equipmentId = uniqueEquipmentId('SD000');
      const inventory = createSoftwareInput({ equipmentId });
      const createMessage_ = createMessage([inventory]);
      const deleteMessage = createMessage([inventory]);

      // First, create the software so it exists in CMP
      await service.handleSoftwareCreate(createMessage_);
      expect(realCallApi).toHaveBeenCalledTimes(1);

      // Clear mock to track only the delete call
      realCallApi.mockClear();
      lastCmpResponse = null;

      // Then, delete the software
      await expect(
        service.handleSoftwareDelete(deleteMessage),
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

    it('SP-DTS-SD-001: should call CMP Software-003 (DELETE /api/v1/software/{category4S}/{id}) when one software delete event is received', async () => {
      const equipmentId = uniqueEquipmentId('SD001');
      const inventory = createSoftwareInput({ equipmentId });
      const message = createMessage([inventory]);

      await service.handleSoftwareDelete(message);

      expect(realCallApi).toHaveBeenCalledTimes(1);
      expect(realCallApi).toHaveBeenCalledWith(
        `/api/v1/software/digitalised-tracking-system/${equipmentId}`,
        'DELETE',
        undefined,
        undefined,
        'XPC',
      );
    });

    it('SP-DTS-SD-002: should call CMP once per software when multiple software deletions are received', async () => {
      const inventories = [
        createSoftwareInput({ equipmentId: uniqueEquipmentId('SD002-1') }),
        createSoftwareInput({ equipmentId: uniqueEquipmentId('SD002-2') }),
      ];
      const message = createMessage(inventories);

      await service.handleSoftwareDelete(message);

      expect(realCallApi).toHaveBeenCalledTimes(2);
    });

    it('SP-DTS-SD-010: should no-op and not call CMP when the input array is empty', async () => {
      const message = createMessage([]);

      await service.handleSoftwareDelete(message);

      expect(realCallApi).not.toHaveBeenCalled();
    });
  });
});
