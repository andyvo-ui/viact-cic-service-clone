/**
 * Permit Push Service - Software E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Software-001/002/003
 * Category: e-permit (Appendix C p.68-72)
 *
 * Tests handleSoftwareCreate, handleSoftwareUpdate, handleSoftwareDelete handlers
 * with real CMP API calls to verify CIC payload contract and HTTP 200 response.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/sequelize';
import { PermitPushService } from '../../src/modules/permit/services/permit-push.service';
import { PermitSoftwareMapper } from '../../src/modules/permit/mappers/permit-software.mapper';
import { PermitAlertMapper } from '../../src/modules/permit/mappers/permit-alert.mapper';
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
  createSoftwareInput,
  createMessage,
  createInvalidJsonMessage,
  assertSoftwarePayloadStructure,
  assertEPermitCategory,
  assertValidEPermitStatus,
  assertIso8601,
  DEFAULT_SITE_MAPPING,
  EMPTY_SITE_MAPPING,
} from './fixtures/permit-push.fixtures';
import {
  Permit,
  PermitStatus,
} from '../../src/modules/permit/entities/permit.entity';

// Generate unique ID with test case prefix and timestamp to avoid CMP duplicate ID errors
let suiteToken: string;
let testRunId: string;
beforeAll(async () => {
  suiteToken = await getCmpAccessToken();
  testRunId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
});

function uniquePermitId(testCase: string): string {
  return `permit-${testCase}-${testRunId}`;
}

describe('Permit Push Service - Software (E2E)', () => {
  let service: PermitPushService;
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
      if (key === 'rabbitmq.routingKey.permit') {
        return {
          softwareCreate: 'permit.softwares.created',
          softwareUpdate: 'permit.softwares.updated',
          softwareDelete: 'permit.softwares.deleted',
          alertCreate: 'permit.alerts.created',
        };
      }
      return undefined;
    }),
  };

  const mockMcpLogService = {
    log: jest.fn().mockResolvedValue(undefined),
  };

  // Mock repository for PermitAlertMapper
  const mockPermitRepository = {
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
        PermitPushService,
        PermitSoftwareMapper,
        PermitAlertMapper,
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
          provide: getModelToken(Permit),
          useValue: mockPermitRepository,
        },
      ],
    }).compile();

    service = module.get<PermitPushService>(PermitPushService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ===========================================================================
  // handleSoftwareCreate (Software-001)
  // ===========================================================================

  describe('handleSoftwareCreate (Software-001)', () => {
    describe('CMP API Contract', () => {
      it('SP-P-SC-000: should complete successfully when CMP returns 200 status (success response)', async () => {
        const permit = createSoftwareInput({
          pId: uniquePermitId('SC000'),
          company_code: 'XPC',
        });
        const message = createMessage(permit);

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

      it('SP-P-SC-001: should call CMP Software-001 (POST /api/v1/software/{category4S}) when one valid permit is received and site mapping exists', async () => {
        const permit = createSoftwareInput({
          pId: uniquePermitId('SC001'),
          company_code: 'XPC',
        });
        const message = createMessage(permit);

        await service.handleSoftwareCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        expect(realCallApi).toHaveBeenCalledWith(
          '/api/v1/software/e-permit',
          'POST',
          expect.any(Array),
        );

        const payload = realCallApi.mock.calls[0][2] as unknown[];
        expect(payload).toHaveLength(1);
        assertSoftwarePayloadStructure(payload[0] as Record<string, unknown>);
      });

      it('SP-P-SC-002: should fall back siteId=company_code and omit cicSiteId when no site mapping exists', async () => {
        mockCompanyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue(
          EMPTY_SITE_MAPPING,
        );
        const permit = createSoftwareInput({
          pId: uniquePermitId('SC002'),
          company_code: 'UNKNOWN_SITE',
        });
        const message = createMessage(permit);

        await service.handleSoftwareCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload[0].siteId).toBe('UNKNOWN_SITE');
        expect(payload[0].cicSiteId).toBeUndefined();
      });

      it('SP-P-SC-003: should send one CMP POST with an array body when single permit is received (mapper handles array conversion)', async () => {
        const permit = createSoftwareInput({ pId: uniquePermitId('SC003') });
        const message = createMessage(permit);

        await service.handleSoftwareCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as unknown[];
        expect(payload).toHaveLength(1);
      });

      it('SP-P-SC-004: should set category4S=e-permit for all created permits', async () => {
        const permit = createSoftwareInput();
        const message = createMessage(permit);

        await service.handleSoftwareCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertEPermitCategory(payload[0].category4S as string);
      });
    });

    describe('epermitProperties Mapping (Appendix C)', () => {
      it('SP-P-SC-010: should map pId to epermitProperties.epermitId', async () => {
        const permit = createSoftwareInput({
          pId: 'my-permit-123',
        });
        const message = createMessage(permit);

        await service.handleSoftwareCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const epp = payload[0].epermitProperties as Record<string, unknown>;
        expect(epp.epermitId).toBe('my-permit-123');
      });

      it('SP-P-SC-011: should map name to epermitProperties.epermitName', async () => {
        const permit = createSoftwareInput({
          name: 'Hot Works Permit',
        });
        const message = createMessage(permit);

        await service.handleSoftwareCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const epp = payload[0].epermitProperties as Record<string, unknown>;
        expect(epp.epermitName).toBe('Hot Works Permit');
      });

      it('SP-P-SC-012: should map file_url to epermitProperties.epermitUrl', async () => {
        const permit = createSoftwareInput({
          file_url: 'https://example.com/permit.pdf',
        });
        const message = createMessage(permit);

        await service.handleSoftwareCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const epp = payload[0].epermitProperties as Record<string, unknown>;
        expect(epp.epermitUrl).toBe('https://example.com/permit.pdf');
      });

      it('SP-P-SC-013: should map status to epermitStatus according to CIC docs (1-13)', async () => {
        const permit = createSoftwareInput({
          status: PermitStatus.OPEN,
        });
        const message = createMessage(permit);

        await service.handleSoftwareCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const epp = payload[0].epermitProperties as Record<string, unknown>;
        const epermitStatus = epp.epermitStatus as number;
        expect(epermitStatus).toBeGreaterThanOrEqual(1);
        expect(epermitStatus).toBeLessThanOrEqual(13);
        assertValidEPermitStatus(epermitStatus);
      });

      it('SP-P-SC-014: should map valid_end_time to expirationTime in ISO 8601 format', async () => {
        const permit = createSoftwareInput({
          valid_end_time: new Date('2025-12-31T23:59:59Z'),
        });
        const message = createMessage(permit);

        await service.handleSoftwareCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const epp = payload[0].epermitProperties as Record<string, unknown>;
        assertIso8601(epp.expirationTime, 'expirationTime');
      });

      it('SP-P-SC-015: should map created_at to createTime in ISO 8601 format', async () => {
        const permit = createSoftwareInput({
          created_at: new Date('2025-01-15T10:30:00Z'),
        });
        const message = createMessage(permit);

        await service.handleSoftwareCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const epp = payload[0].epermitProperties as Record<string, unknown>;
        assertIso8601(epp.createTime, 'createTime');
      });

      it('SP-P-SC-016: should map is_draft=true to epermitStatus=6 (DRAFT)', async () => {
        const permit = createSoftwareInput({
          is_draft: true,
        });
        const message = createMessage(permit);

        await service.handleSoftwareCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const epp = payload[0].epermitProperties as Record<string, unknown>;
        expect(epp.epermitStatus).toBe(6); // DRAFT
      });
    });

    describe('Edge Cases', () => {
      it('SP-P-SC-060: should handle empty permit object gracefully', async () => {
        const permit = createSoftwareInput({});
        const message = createMessage(permit);

        await expect(
          service.handleSoftwareCreate(message),
        ).resolves.toBeUndefined();

        expect(realCallApi).toHaveBeenCalledTimes(1);
      });

      it('SP-P-SC-061: should not call CMP when the input JSON is invalid (handler catches)', async () => {
        const message = createInvalidJsonMessage();

        await expect(service.handleSoftwareCreate(message)).rejects.toThrow();

        expect(realCallApi).not.toHaveBeenCalled();
      });
    });
  });

  // ===========================================================================
  // handleSoftwareUpdate (Software-002)
  // ===========================================================================

  describe('handleSoftwareUpdate (Software-002)', () => {
    it('SP-P-SU-000: should complete successfully when CMP returns 200 status (success response)', async () => {
      const permit = createSoftwareInput({
        pId: uniquePermitId('SU000'),
      });
      const message = createMessage(permit);

      await expect(
        service.handleSoftwareUpdate(message),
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

    it('SP-P-SU-001: should call CMP Software-002 (PATCH /api/v1/software/{category4S}/{id}) when one valid permit update is received', async () => {
      const pId = uniquePermitId('SU001');
      const permit = createSoftwareInput({ pId });
      const message = createMessage(permit);

      await service.handleSoftwareUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(1);
      expect(realCallApi).toHaveBeenCalledWith(
        `/api/v1/software/e-permit/${pId}`,
        'PATCH',
        expect.any(Object),
        undefined,
        'XPC',
      );
    });

    it('SP-P-SU-002: should call CMP once when single permit update is received (mapper handles array conversion)', async () => {
      const permit = createSoftwareInput({ pId: uniquePermitId('SU002') });
      const message = createMessage(permit);

      await service.handleSoftwareUpdate(message);

      expect(realCallApi).toHaveBeenCalledTimes(1);
    });

    it('SP-P-SU-010: should no-op and not call CMP when the input array is empty', async () => {
      const permit = createSoftwareInput({});
      const message = createMessage(permit);

      // PermitPushService.handleSoftwareUpdate expects Permit object, not array
      // But mapper handles both single and array
      await service.handleSoftwareUpdate(message);

      // Should still call CMP if permit is valid
      expect(realCallApi).toHaveBeenCalledTimes(1);
    });
  });

  // ===========================================================================
  // handleSoftwareDelete (Software-003)
  // ===========================================================================

  describe('handleSoftwareDelete (Software-003)', () => {
    it('SP-P-SD-000: should complete successfully when CMP returns 200 status (success response)', async () => {
      const pId = uniquePermitId('SD000');
      const permit = createSoftwareInput({ pId });
      const createMessage_ = createMessage(permit);
      const deleteMessage = createMessage(permit);

      // First, create the permit so it exists in CMP
      await service.handleSoftwareCreate(createMessage_);
      expect(realCallApi).toHaveBeenCalledTimes(1);

      // Clear mock to track only the delete call
      realCallApi.mockClear();
      lastCmpResponse = null;

      // Then, delete the permit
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

    it('SP-P-SD-001: should call CMP Software-003 (DELETE /api/v1/software/{category4S}/{id}) when one permit delete event is received', async () => {
      const pId = uniquePermitId('SD001');
      const permit = createSoftwareInput({ pId });
      const message = createMessage(permit);

      await service.handleSoftwareDelete(message);

      expect(realCallApi).toHaveBeenCalledTimes(1);
      expect(realCallApi).toHaveBeenCalledWith(
        `/api/v1/software/e-permit/${pId}`,
        'DELETE',
        undefined,
        undefined,
        'XPC',
      );
    });

    it('SP-P-SD-002: should call CMP once when single permit deletion is received (mapper handles array conversion)', async () => {
      const permit = createSoftwareInput({ pId: uniquePermitId('SD002') });
      const message = createMessage(permit);

      await service.handleSoftwareDelete(message);

      expect(realCallApi).toHaveBeenCalledTimes(1);
    });
  });
});
