import { Test, TestingModule } from '@nestjs/testing';
import { PermitAlertMapper } from './permit-alert.mapper';
import { CompanyService } from '../../company/services/company.service';
import { PermitLogTypes, PermitStatus } from '../interface';
import { AlertLevel } from '../../mcp/enums/alert-level.enum';
import { AlertStatus } from '../../mcp/enums/alert-status.enum';
import { CicSoftwareCategory } from '../../mcp/enums/software-category.enum';
import { PermitAlertType } from '../constants/alert-type.constant';

describe('PermitAlertMapper', () => {
  let mapper: PermitAlertMapper;
  let companyService: jest.Mocked<CompanyService>;

  const mockPermitLog = {
    id: 'log-123',
    permit_id: 456,
    type: PermitLogTypes.EXPIRED,
    log: {},
    created_by_id: 'user-1',
    created_by_email: 'test@example.com',
    created_by_name: 'Test User',
    timestamps: 1706400000, // 2024-01-28 00:00:00
    permit: {
      id: 456,
      pId: 'PERMIT-001',
      company_code: 'SITE-123',
      valid_start_time: new Date('2024-01-01'),
      valid_end_time: new Date('2024-01-27'),
      status: PermitStatus.EXPIRED,
      name: 'Test Permit',
      address: '123 Test St',
      created_at: new Date('2024-01-01'),
      updated_at: new Date('2024-01-27'),
    },
  };

  beforeEach(async () => {
    const mockCompanyService = {
      findAndMapCompanyCodeWithCicSiteId: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PermitAlertMapper,
        {
          provide: CompanyService,
          useValue: mockCompanyService,
        },
      ],
    }).compile();

    mapper = module.get<PermitAlertMapper>(PermitAlertMapper);
    companyService = module.get(CompanyService);
  });

  describe('toAlert', () => {
    it('should map single PermitLog to McpAlert array', async () => {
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
      const logs = [mockPermitLog, { ...mockPermitLog, id: 'log-456' }];
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-123': { siteId: 'SITE-123', cicSiteId: 789 },
      });

      const result = await mapper.toAlert(logs);

      expect(result).toHaveLength(2);
      expect(result[0].alertProperties.alertId).toBe('log-123');
      expect(result[1].alertProperties.alertId).toBe('log-456');
    });

    it('should use company_code as siteId when mapping not found', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(mockPermitLog);

      expect(result[0].siteId).toBe('SITE-123');
      expect(result[0].cicSiteId).toBeUndefined();
    });

    it('should set EXPIRATION alert type for EXPIRED log type', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(mockPermitLog);

      expect(result[0].alertProperties.alertType).toBe(
        PermitAlertType.EXPIRATION.toString(),
      );
    });

    it('should set CRITICAL alert level for EXPIRED log type', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(mockPermitLog);

      expect(result[0].alertProperties.alertLevel).toBe(AlertLevel.CRITICAL);
    });

    it('should set STATUS_CHANGE alert type for STATUS_CHANGED log type', async () => {
      const statusLog = {
        ...mockPermitLog,
        type: PermitLogTypes.STATUS_CHANGED,
      };
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(statusLog);

      expect(result[0].alertProperties.alertType).toBe(
        PermitAlertType.STATUS_CHANGE.toString(),
      );
    });

    it('should set MAJOR alert level for STATUS_CHANGED log type', async () => {
      const statusLog = {
        ...mockPermitLog,
        type: PermitLogTypes.STATUS_CHANGED,
      };
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(statusLog);

      expect(result[0].alertProperties.alertLevel).toBe(AlertLevel.MAJOR);
    });

    it('should set UNPROCESSED alert status', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(mockPermitLog);

      expect(result[0].alertProperties.alertStatus).toBe(
        AlertStatus.UNPROCESSED,
      );
    });

    it('should convert timestamps from seconds to ISO string', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(mockPermitLog);

      expect(result[0].alertProperties.alertTime).toBe(
        '2024-01-28T00:00:00.000Z',
      );
    });

    it('should include multi-language alert message', async () => {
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
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(mockPermitLog);

      expect(result[0].additionalProperties).toHaveProperty('description');
      const description = JSON.parse(
        result[0].additionalProperties!.description!,
      ) as { expirationTime: string; permitStatus: string };
      expect(description).toMatchObject({
        expirationTime: '2024-01-27T00:00:00.000Z',
        permitStatus: PermitStatus.EXPIRED,
      });
    });
  });
});
