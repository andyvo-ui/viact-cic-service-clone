/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/sequelize';
import { PermitAlertMapper } from '../../mappers/permit-alert.mapper';
import { CompanyService } from '../../../company/services/company.service';
import { Permit } from '../../entities/permit.entity';
import { PermitLogTypes } from '../../interface';
import { AlertLevel } from '../../../mcp/enums/alert-level.enum';
import { AlertStatus } from '../../../mcp/enums/alert-status.enum';
import { CicSoftwareCategory } from '../../../mcp/enums/software-category.enum';
import { PermitAlertType } from '../../constants/alert-type.constant';
import { createMockPermitLog } from '../helpers/mock-factories';

describe('PermitAlertMapper', () => {
  let mapper: PermitAlertMapper;
  let companyService: jest.Mocked<CompanyService>;
  let permitRepository: jest.Mocked<typeof Permit>;

  beforeEach(async () => {
    const mockCompanyService = {
      findAndMapCompanyCodeWithCicSiteId: jest.fn(),
    };

    const mockPermitRepository = {
      findAll: jest.fn(),
      findOne: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PermitAlertMapper,
        {
          provide: CompanyService,
          useValue: mockCompanyService,
        },
        {
          provide: getModelToken(Permit),
          useValue: mockPermitRepository,
        },
      ],
    }).compile();

    mapper = module.get<PermitAlertMapper>(PermitAlertMapper);
    companyService = module.get(CompanyService);
    permitRepository = module.get(getModelToken(Permit));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('toAlert', () => {
    it('should map single PermitLog to McpAlert array', async () => {
      const mockPermitLog = createMockPermitLog();
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-123': { siteId: 'SITE-123', cicSiteId: 789 },
      });

      const result = await mapper.toAlert(mockPermitLog);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        category4S: CicSoftwareCategory.E_PERMIT,
        siteId: 'SITE-123',
        cicSiteId: 789,
        deviceSn: 'PERMIT-001',
      });
      expect(result[0].pushAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    });

    it('should map array of PermitLogs to McpAlert array', async () => {
      const mockPermitLog = createMockPermitLog();
      const logs = [
        mockPermitLog,
        createMockPermitLog({ id: 'log-456' }),
      ];
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-123': { siteId: 'SITE-123', cicSiteId: 789 },
      });

      const result = await mapper.toAlert(logs);

      expect(result).toHaveLength(2);
      expect(result[0].alertProperties.alertId).toBe('log-123');
      expect(result[1].alertProperties.alertId).toBe('log-456');
    });

    it('should use company_code as siteId when mapping not found', async () => {
      const mockPermitLog = createMockPermitLog();
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(mockPermitLog);

      expect(result[0].siteId).toBe('SITE-123');
      expect(result[0].cicSiteId).toBeUndefined();
    });

    it('should set EXPIRATION alert type for EXPIRED log type', async () => {
      const mockPermitLog = createMockPermitLog();
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(mockPermitLog);

      expect(result[0].alertProperties.alertType).toBe(
        PermitAlertType.EXPIRATION,
      );
    });

    it('should set CRITICAL alert level for EXPIRED log type', async () => {
      const mockPermitLog = createMockPermitLog();
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(mockPermitLog);

      expect(result[0].alertProperties.alertLevel).toBe(AlertLevel.CRITICAL);
    });

    it('should set STATUS_CHANGE alert type for STATUS_CHANGED log type', async () => {
      const statusLog = createMockPermitLog({
        type: PermitLogTypes.STATUS_CHANGED,
      });
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(statusLog);

      expect(result[0].alertProperties.alertType).toBe(
        PermitAlertType.STATUS_CHANGE,
      );
    });

    it('should set MAJOR alert level for STATUS_CHANGED log type', async () => {
      const statusLog = createMockPermitLog({
        type: PermitLogTypes.STATUS_CHANGED,
      });
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(statusLog);

      expect(result[0].alertProperties.alertLevel).toBe(AlertLevel.MAJOR);
    });

    it('should set PROCESSED alert status', async () => {
      const mockPermitLog = createMockPermitLog();
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(mockPermitLog);

      expect(result[0].alertProperties.alertStatus).toBe(
        AlertStatus.PROCESSED,
      );
    });

    it('should convert timestamps from seconds to ISO string', async () => {
      const mockPermitLog = createMockPermitLog();
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(mockPermitLog);

      expect(result[0].alertProperties.alertTime).toBe(
        '2024-01-28T00:00:00.000Z',
      );
    });

    it('should include multi-language alert message', async () => {
      const mockPermitLog = createMockPermitLog();
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(mockPermitLog);

      expect(result[0].alertProperties.alertMessage).toHaveProperty('en-HK');
      expect(result[0].alertProperties.alertMessage).toHaveProperty('zh-HK');
      expect(result[0].alertProperties.alertMessage).toHaveProperty('zh-CN');
      expect(result[0].alertProperties.alertMessage['en-HK']).toContain(
        'expired',
      );
    });

    it('should include additionalProperties with expiration time', async () => {
      const mockPermitLog = createMockPermitLog();
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(mockPermitLog);

      expect(result[0].additionalProperties).toHaveProperty('description');
      const description = JSON.parse(
        result[0].additionalProperties!.description!,
      ) as { expirationTime: string; permitStatus: string };
      // valid_end_time is '2024-01-27T23:59:59+08:00' which converts to '2024-01-27T15:59:59.000Z' in UTC
      expect(description).toMatchObject({
        expirationTime: '2024-01-27T15:59:59.000Z',
        permitStatus: 'expired',
      });
    });
  });
});

