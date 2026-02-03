import { Test, TestingModule } from '@nestjs/testing';
import { SmartGateAlertMapper } from '../../mappers/smart-gate-alert.mapper';
import { CompanyService } from '../../../company/services/company.service';
import { CicDeviceCategory } from '../../../mcp/enums/device-category.enum';
import { InOutType } from '../../enums/InOutType';
import { createMockSmartGateEventLog } from '../helpers/mock-factories';
import { SmartGateDevice } from '../../entities/smart-gate-device.entity';

describe('SmartGateAlertMapper', () => {
  let mapper: SmartGateAlertMapper;
  let companyService: jest.Mocked<CompanyService>;

  beforeEach(async () => {
    const mockCompanyService = {
      findAndMapCompanyCodeWithCicSiteId: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SmartGateAlertMapper,
        {
          provide: CompanyService,
          useValue: mockCompanyService,
        },
      ],
    }).compile();

    mapper = module.get<SmartGateAlertMapper>(SmartGateAlertMapper);
    companyService = module.get(CompanyService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('toAlert', () => {
    it('should map single event log to McpAlert array', async () => {
      const mockEventLog = createMockSmartGateEventLog();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toAlert(mockEventLog);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        category4S: CicDeviceCategory.OTHERS, // Smart gate uses OTHERS category
        siteId: 'XPC',
        cicSiteId: 123,
        deviceSn: 'SG.smart-gate-device-123',
      });
      expect(result[0].alertProperties.alertId).toBe(mockEventLog.id);
      expect(result[0].alertProperties.alertType).toBe(InOutType.IN);
      expect(result[0].alertProperties.alertLevel).toBe(0); // Notification
      expect(result[0].alertProperties.alertStatus).toBe(2); // Processed
      expect(result[0].alertProperties.alertMessage).toHaveProperty('en-HK');
      expect(result[0].alertProperties.alertMessage).toHaveProperty('zh-HK');
      expect(result[0].alertProperties.alertMessage).toHaveProperty('zh-CN');
      expect(result[0].alertProperties.alertTime).toMatch(
        /^\d{4}-\d{2}-\d{2}T/,
      );
      expect(result[0].pushAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    });

    it('should map array of event logs to McpAlert array', async () => {
      const mockEventLogs = [
        createMockSmartGateEventLog({ id: 'event-1', device_id: 'DEV-001' }),
        createMockSmartGateEventLog({ id: 'event-2', device_id: 'DEV-002' }),
      ];

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockEventLogs);

      expect(result).toHaveLength(2);
      expect(result[0].deviceSn).toBe('SG.DEV-001');
      expect(result[1].deviceSn).toBe('SG.DEV-002');
    });

    it('should use company_code as siteId if mapping not found', async () => {
      const mockEventLog = createMockSmartGateEventLog();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(mockEventLog);

      expect(result[0].siteId).toBe('XPC');
      expect(result[0].cicSiteId).toBeUndefined();
    });

    it('should map IN type event log correctly', async () => {
      const mockEventLog = createMockSmartGateEventLog({
        inout_type: InOutType.IN,
        worker_name: 'John Doe',
        employee_id: 'EMP-001',
        device: {
          id: 'device-123',
          name: 'Gate A',
        } as SmartGateDevice,
      });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockEventLog);

      expect(result[0].alertProperties.alertType).toBe(InOutType.IN);
      expect(result[0].alertProperties.alertMessage['en-HK']).toContain(
        'Entered',
      );
      expect(result[0].alertProperties.alertMessage['en-HK']).toContain(
        'John Doe',
      );
      expect(result[0].alertProperties.alertMessage['en-HK']).toContain(
        'EMP-001',
      );
      expect(result[0].alertProperties.alertMessage['zh-HK']).toContain('入');
      expect(result[0].alertProperties.alertMessage['zh-CN']).toContain('入');
    });

    it('should map OUT type event log correctly', async () => {
      const mockEventLog = createMockSmartGateEventLog({
        inout_type: InOutType.OUT,
        worker_name: 'Jane Smith',
        employee_id: 'EMP-002',
        device: {
          id: 'device-123',
          name: 'Gate B',
        } as SmartGateDevice,
      });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockEventLog);

      expect(result[0].alertProperties.alertType).toBe(InOutType.OUT);
      expect(result[0].alertProperties.alertMessage['en-HK']).toContain(
        'Exited',
      );
      expect(result[0].alertProperties.alertMessage['en-HK']).toContain(
        'Jane Smith',
      );
      expect(result[0].alertProperties.alertMessage['en-HK']).toContain(
        'EMP-002',
      );
      expect(result[0].alertProperties.alertMessage['zh-HK']).toContain('出');
      expect(result[0].alertProperties.alertMessage['zh-CN']).toContain('出');
    });

    it('should handle event log without device name', async () => {
      const mockEventLog = createMockSmartGateEventLog({
        device: {
          id: 'device-123',
          name: undefined,
        } as SmartGateDevice,
      });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockEventLog);

      expect(result[0].alertProperties.alertMessage['en-HK']).toContain(
        'undefined',
      );
    });

    it('should handle event log without device', async () => {
      const mockEventLog = createMockSmartGateEventLog({
        device: undefined,
      });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockEventLog);

      expect(result[0].alertProperties.alertMessage['en-HK']).toContain(
        'undefined',
      );
    });

    it('should convert event_time to ISO string', async () => {
      const testDate = new Date('2025-10-01T10:25:30.000Z');
      const mockEventLog = createMockSmartGateEventLog({
        event_time: testDate,
      });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockEventLog);

      expect(result[0].alertProperties.alertTime).toBe(testDate.toISOString());
    });

    it('should handle event_time as string', async () => {
      const testDate = new Date('2025-10-01T10:25:30.000Z');
      const mockEventLog = createMockSmartGateEventLog({
        event_time: testDate,
      });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockEventLog);

      expect(result[0].alertProperties.alertTime).toMatch(
        /^\d{4}-\d{2}-\d{2}T/,
      );
    });

    it('should always set alertLevel to 0 (Notification)', async () => {
      const mockEventLog = createMockSmartGateEventLog();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockEventLog);

      expect(result[0].alertProperties.alertLevel).toBe(0);
    });

    it('should always set alertStatus to 2 (Processed)', async () => {
      const mockEventLog = createMockSmartGateEventLog();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockEventLog);

      expect(result[0].alertProperties.alertStatus).toBe(2);
    });

    it('should handle multiple company codes', async () => {
      const mockEventLogs = [
        createMockSmartGateEventLog({ company_code: 'XPC' }),
        createMockSmartGateEventLog({
          company_code: 'YPC',
          device_id: 'DEV-002',
        }),
      ];

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
        YPC: { siteId: 'YPC', cicSiteId: 456 },
      });

      const result = await mapper.toAlert(mockEventLogs);

      expect(result).toHaveLength(2);
      expect(result[0].siteId).toBe('XPC');
      expect(result[0].cicSiteId).toBe(123);
      expect(result[1].siteId).toBe('YPC');
      expect(result[1].cicSiteId).toBe(456);
    });

    it('should always set category4S to OTHERS', async () => {
      const mockEventLog = createMockSmartGateEventLog();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockEventLog);

      expect(result[0].category4S).toBe(CicDeviceCategory.OTHERS);
    });
  });

  describe('toAlertUpdate', () => {
    it('should map single event log to McpAlertUpdate array', async () => {
      const mockEventLog = createMockSmartGateEventLog();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toAlertUpdate(mockEventLog);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        category4S: CicDeviceCategory.OTHERS,
        siteId: 'XPC',
        cicSiteId: 123,
        deviceSn: 'SG.smart-gate-device-123',
      });
      expect(result[0].alertProperties.alertId).toBe(mockEventLog.id);
      // pushAt should not be in update
      expect(result[0]).not.toHaveProperty('pushAt');
    });

    it('should map array of event logs to McpAlertUpdate array', async () => {
      const mockEventLogs = [
        createMockSmartGateEventLog({ id: 'event-1', device_id: 'DEV-001' }),
        createMockSmartGateEventLog({ id: 'event-2', device_id: 'DEV-002' }),
      ];

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlertUpdate(mockEventLogs);

      expect(result).toHaveLength(2);
      expect(result[0].deviceSn).toBe('SG.DEV-001');
      expect(result[1].deviceSn).toBe('SG.DEV-002');
    });

    it('should use company_code as siteId if mapping not found', async () => {
      const mockEventLog = createMockSmartGateEventLog();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlertUpdate(mockEventLog);

      expect(result[0].siteId).toBe('XPC');
      expect(result[0].cicSiteId).toBeUndefined();
    });
  });
});
