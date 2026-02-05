/**
 * Permit Push Service - Alert E2E Tests
 * CIC SSSS API Framework Baseline v0.12 - Alert-001
 * Category: e-permit (Appendix E)
 *
 * Tests handleAlertCreate handler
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
  createAlertInput,
  createSoftwareInput,
  createMessage,
  createInvalidJsonMessage,
  assertAlertPayloadStructure,
  assertEPermitCategory,
  assertValidAlertLevel,
  assertValidAlertStatus,
  assertValidAlertType,
  assertAlertMessageLocales,
  assertIso8601,
  ALERT_TYPE_CASES,
  DEFAULT_SITE_MAPPING,
  EMPTY_SITE_MAPPING,
} from './fixtures/permit-push.fixtures';
import { Permit } from '../../src/modules/permit/entities/permit.entity';
import { PermitLogTypes } from '../../src/modules/permit/interface';
import { PermitStatus } from '../../src/modules/permit/entities/permit.entity';

// Generate unique ID with test case prefix and timestamp to avoid CMP duplicate ID errors
let suiteToken: string;
let testRunId: string;
beforeAll(async () => {
  suiteToken = await getCmpAccessToken();
  testRunId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
});

function uniqueAlertId(testCase: string): string {
  return `log-${testCase}-${testRunId}`;
}

describe('Permit Push Service - Alerts (E2E)', () => {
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
    findByPk: jest.fn().mockResolvedValue(null),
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

    // Setup mock permit repository to return permit for alerts
    mockPermitRepository.findByPk = jest
      .fn()
      .mockImplementation(async (id: number) => {
        return createSoftwareInput({
          id,
          pId: `permit-${id}`,
          company_code: 'XPC',
          status: PermitStatus.OPEN,
        });
      });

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
  // handleAlertCreate (Alert-001)
  // ===========================================================================

  describe('handleAlertCreate (Alert-001)', () => {
    describe('CMP API Contract', () => {
      it('SP-P-AC-000: should complete successfully when CMP returns 200 status (success response)', async () => {
        const permit = createSoftwareInput({ id: 1, company_code: 'XPC' });
        const alert = createAlertInput({
          id: uniqueAlertId('AC000'),
          permit_id: permit.id,
          permit,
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

      it('SP-P-AC-001: should call CMP Alert-001 (POST /api/v1/alerts) with an array body when one valid alert event is received', async () => {
        const permit = createSoftwareInput({ id: 1, company_code: 'XPC' });
        const alert = createAlertInput({
          id: uniqueAlertId('AC001'),
          permit_id: permit.id,
          permit,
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

      it('SP-P-AC-002: should call CMP once with an array body when multiple valid alert events are received', async () => {
        const permit1 = createSoftwareInput({ id: 1, company_code: 'XPC' });
        const permit2 = createSoftwareInput({ id: 2, company_code: 'XPC' });
        const permit3 = createSoftwareInput({ id: 3, company_code: 'XPC' });
        const alerts = [
          createAlertInput({
            id: uniqueAlertId('AC002-1'),
            permit_id: permit1.id,
            permit: permit1,
          }),
          createAlertInput({
            id: uniqueAlertId('AC002-2'),
            permit_id: permit2.id,
            permit: permit2,
          }),
          createAlertInput({
            id: uniqueAlertId('AC002-3'),
            permit_id: permit3.id,
            permit: permit3,
          }),
        ];
        const message = createMessage(alerts);

        await service.handleAlertCreate(message);

        expect(realCallApi).toHaveBeenCalledTimes(1);
        const payload = realCallApi.mock.calls[0][2] as unknown[];
        expect(payload).toHaveLength(3);
      });

      it('SP-P-AC-003: should set category4S=e-permit for all created alerts', async () => {
        const permit = createSoftwareInput({ id: 1, company_code: 'XPC' });
        const alert = createAlertInput({
          id: uniqueAlertId('AC003'),
          permit_id: permit.id,
          permit,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertEPermitCategory(payload[0].category4S as string);
      });

      it('SP-P-AC-004: should use permit.pId as deviceSn', async () => {
        const permit = createSoftwareInput({
          id: 1,
          pId: 'my-permit-123',
          company_code: 'XPC',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC004'),
          permit_id: permit.id,
          permit,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        expect(payload[0].deviceSn).toBe('my-permit-123');
      });

      it('SP-P-AC-005: should output pushAt in ISO 8601 with timezone', async () => {
        const permit = createSoftwareInput({ id: 1, company_code: 'XPC' });
        const alert = createAlertInput({
          id: uniqueAlertId('AC005'),
          permit_id: permit.id,
          permit,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        assertIso8601(payload[0].pushAt, 'pushAt');
      });

      it('SP-P-AC-006: should output alertProperties.alertTime in ISO 8601', async () => {
        const permit = createSoftwareInput({ id: 1, company_code: 'XPC' });
        const alert = createAlertInput({
          id: uniqueAlertId('AC006'),
          permit_id: permit.id,
          permit,
          timestamps: Math.floor(
            new Date('2025-01-15T10:30:00Z').getTime() / 1000,
          ),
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

      it('SP-P-AC-007: should set alertLevel within allowed range (0..2)', async () => {
        const permit = createSoftwareInput({ id: 1, company_code: 'XPC' });
        const alert = createAlertInput({
          id: uniqueAlertId('AC007'),
          permit_id: permit.id,
          permit,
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

      it('SP-P-AC-008: should set alertStatus within allowed range (0..2)', async () => {
        const permit = createSoftwareInput({ id: 1, company_code: 'XPC' });
        const alert = createAlertInput({
          id: uniqueAlertId('AC008'),
          permit_id: permit.id,
          permit,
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
        'SP-P-AC-0$# should map log type to $expected for $description',
        async ({ type, expected, expectedLevel }) => {
          const permit = createSoftwareInput({
            id: 1,
            company_code: 'XPC',
          });
          const alert = createAlertInput({
            id: uniqueAlertId('AC010'),
            permit_id: permit.id,
            permit,
            type,
          });
          const message = createMessage([alert]);

          await service.handleAlertCreate(message);

          const payload = realCallApi.mock.calls[0][2] as Record<
            string,
            unknown
          >[];
          const ap = payload[0].alertProperties as Record<string, unknown>;
          expect(ap.alertType).toBe(expected);
          expect(ap.alertLevel).toBe(expectedLevel);
          assertValidAlertType(ap.alertType as string);
        },
      );
    });

    describe('alertMessage Mapping (Appendix E)', () => {
      it('SP-P-AC-020: should include alertMessage with required locales (en-HK, zh-HK, zh-CN)', async () => {
        const permit = createSoftwareInput({ id: 1, company_code: 'XPC' });
        const alert = createAlertInput({
          id: uniqueAlertId('AC020'),
          permit_id: permit.id,
          permit,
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

      it('SP-P-AC-021: should generate alertMessage based on log type (STATUS_CHANGED)', async () => {
        const permit = createSoftwareInput({
          id: 1,
          company_code: 'XPC',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC021'),
          permit_id: permit.id,
          permit,
          type: PermitLogTypes.STATUS_CHANGED,
          log: {
            from_status: PermitStatus.OPEN,
            to_status: PermitStatus.WORK_STARTED,
          },
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        const alertMsg = ap.alertMessage as Record<string, string>;
        expect(alertMsg['en-HK']).toContain('Status changed');
        expect(alertMsg['zh-HK']).toContain('狀態');
        expect(alertMsg['zh-CN']).toContain('状态');
      });

      it('SP-P-AC-022: should generate alertMessage for EXPIRED log type', async () => {
        const permit = createSoftwareInput({
          id: 1,
          company_code: 'XPC',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC022'),
          permit_id: permit.id,
          permit,
          type: PermitLogTypes.EXPIRED,
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        const payload = realCallApi.mock.calls[0][2] as Record<
          string,
          unknown
        >[];
        const ap = payload[0].alertProperties as Record<string, unknown>;
        const alertMsg = ap.alertMessage as Record<string, string>;
        expect(alertMsg['en-HK']).toContain('expired');
        expect(alertMsg['zh-HK']).toContain('過期');
        expect(alertMsg['zh-CN']).toContain('过期');
      });
    });

    describe('Site Mapping', () => {
      it('SP-P-AC-030: should use siteId from mapping when company mapping exists', async () => {
        mockCompanyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue(
          {
            XPC: { siteId: 'MAPPED_SITE', cicSiteId: 2001 },
          },
        );
        const permit = createSoftwareInput({
          id: 1,
          company_code: 'XPC',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC030'),
          permit_id: permit.id,
          permit,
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

      it('SP-P-AC-031: should fall back to company_code when no mapping exists', async () => {
        mockCompanyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue(
          EMPTY_SITE_MAPPING,
        );
        const permit = createSoftwareInput({
          id: 1,
          company_code: 'UNKNOWN_SITE',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC031'),
          permit_id: permit.id,
          permit,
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
      it('SP-P-AC-060: should no-op and not call CMP when the input array is empty', async () => {
        const message = createMessage([]);

        await service.handleAlertCreate(message);

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-P-AC-061: should not call CMP when the input JSON is invalid (handler catches)', async () => {
        const message = createInvalidJsonMessage();

        await expect(service.handleAlertCreate(message)).rejects.toThrow();

        expect(realCallApi).not.toHaveBeenCalled();
      });

      it('SP-P-AC-062: should fetch permit from repository when permit relation is missing', async () => {
        const permit = createSoftwareInput({
          id: 1,
          company_code: 'XPC',
        });
        const alert = createAlertInput({
          id: uniqueAlertId('AC062'),
          permit_id: permit.id,
          permit: null, // Missing permit relation
        });
        const message = createMessage([alert]);

        await service.handleAlertCreate(message);

        // Should fetch permit from repository
        expect(mockPermitRepository.findByPk).toHaveBeenCalledWith(permit.id);
        expect(realCallApi).toHaveBeenCalledTimes(1);
      });
    });
  });
});
