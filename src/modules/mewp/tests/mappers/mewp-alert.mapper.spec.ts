/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/sequelize';
import { MewpAlertMapper } from '../../mappers/mewp-alert.mapper';
import { CompanyService } from '../../../company/services/company.service';
import MewpDevice from '../../entities/mewp-device.entity';
import { CicDeviceCategory } from '../../../mcp/enums/device-category.enum';
import { MewpAlertType } from '../../enums/mewp-alert-type.enum';
import { MewpAlertLevel } from '../../enums/mewp-alert-level.enum';
import { MewpAlertStatus } from '../../enums/mewp-alert-status.enum';
import {
  createMockMewpAlert,
  createMockMewpDevice,
  createPastDate,
  createFutureDate,
} from '../helpers/mock-factories';

describe('MewpAlertMapper', () => {
  let mapper: MewpAlertMapper;
  let mewpDeviceRepository: jest.Mocked<typeof MewpDevice>;
  let companyService: jest.Mocked<CompanyService>;

  beforeEach(async () => {
    const mockMewpDeviceRepository = {
      findAll: jest.fn(),
    };

    const mockCompanyService = {
      findAndMapCompanyCodeWithCicSiteId: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MewpAlertMapper,
        {
          provide: getModelToken(MewpDevice),
          useValue: mockMewpDeviceRepository,
        },
        {
          provide: CompanyService,
          useValue: mockCompanyService,
        },
      ],
    }).compile();

    mapper = module.get<MewpAlertMapper>(MewpAlertMapper);
    mewpDeviceRepository = module.get(getModelToken(MewpDevice));
    companyService = module.get(CompanyService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('toAlert', () => {
    it('should map single alert to McpAlert array', async () => {
      const mockAlert = createMockMewpAlert();
      const mockDevice = createMockMewpDevice({ id: mockAlert.mewp_id });

      mewpDeviceRepository.findAll.mockResolvedValue([mockDevice]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        category4S: CicDeviceCategory.MEWP,
        siteId: 'XPC',
        cicSiteId: 123,
        deviceSn: 'MW.MEWP-001',
      });
      expect(result[0].alertProperties.alertId).toBe(mockAlert.id);
      expect(result[0].alertProperties.alertType).toBe(
        MewpAlertType.LOW_BATTERY,
      );
      expect(result[0].alertProperties.alertLevel).toBe(
        MewpAlertLevel.NOTIFICATION,
      );
      expect(result[0].alertProperties.alertStatus).toBe(
        MewpAlertStatus.UNPROCESSED,
      );
      expect(result[0].alertProperties.alertMessage).toMatchObject({
        'en-HK': 'Low battery',
        'zh-HK': 'N/A',
        'zh-CN': 'N/A',
      });
      expect(result[0].alertProperties.alertTime).toMatch(
        /^\d{4}-\d{2}-\d{2}T/,
      );
      expect(result[0].additionalProperties.notifyRecipient).toMatchObject({
        name: 'Mike',
        phone: '65460369',
      });
      expect(result[0].pushAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    });

    it('should map array of alerts to McpAlert array', async () => {
      const mockDevice1 = createMockMewpDevice({ id: 'device-1' });
      const mockDevice2 = createMockMewpDevice({ id: 'device-2' });
      const mockAlerts = [
        createMockMewpAlert({
          id: 'alert-1',
          mewp_id: 'device-1',
          device_id: 'DEV-001',
        }),
        createMockMewpAlert({
          id: 'alert-2',
          mewp_id: 'device-2',
          device_id: 'DEV-002',
        }),
      ];

      mewpDeviceRepository.findAll.mockResolvedValue([
        mockDevice1,
        mockDevice2,
      ]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockAlerts);

      expect(result).toHaveLength(2);
      expect(result[0].deviceSn).toBe('MW.DEV-001');
      expect(result[1].deviceSn).toBe('MW.DEV-002');
    });

    it('should return empty array if device not found', async () => {
      const mockAlert = createMockMewpAlert();

      mewpDeviceRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result).toHaveLength(0);
    });

    it('should filter out alerts with missing devices', async () => {
      const mockDevice1 = createMockMewpDevice({ id: 'device-1' });
      const mockAlerts = [
        createMockMewpAlert({ id: 'alert-1', mewp_id: 'device-1' }),
        createMockMewpAlert({ id: 'alert-2', mewp_id: 'device-2' }), // Device not found
      ];

      mewpDeviceRepository.findAll.mockResolvedValue([mockDevice1]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockAlerts);

      expect(result).toHaveLength(1);
      expect(result[0].alertProperties.alertId).toBe('alert-1');
    });

    it('should use alert.company_code if available, otherwise use device.company_code', async () => {
      const mockAlert = createMockMewpAlert({ company_code: 'YPC' });
      const mockDevice = createMockMewpDevice({
        id: mockAlert.mewp_id,
        company_code: 'XPC',
      });

      mewpDeviceRepository.findAll.mockResolvedValue([mockDevice]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        YPC: { siteId: 'YPC', cicSiteId: 456 },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].siteId).toBe('YPC');
    });

    it('should use device.company_code if alert.company_code not available', async () => {
      const mockAlert = createMockMewpAlert({ company_code: '' });
      const mockDevice = createMockMewpDevice({
        id: mockAlert.mewp_id,
        company_code: 'XPC',
      });

      mewpDeviceRepository.findAll.mockResolvedValue([mockDevice]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].siteId).toBe('XPC');
    });

    it('should use alert.device_id if available, otherwise use device.device_id', async () => {
      const mockAlert = createMockMewpAlert({ device_id: 'ALERT-DEVICE-ID' });
      const mockDevice = createMockMewpDevice({
        id: mockAlert.mewp_id,
        device_id: 'DEVICE-DEVICE-ID',
      });

      mewpDeviceRepository.findAll.mockResolvedValue([mockDevice]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].deviceSn).toBe('MW.ALERT-DEVICE-ID');
    });

    it('should default message to N/A if not provided', async () => {
      const mockAlert = createMockMewpAlert({ message: undefined });
      const mockDevice = createMockMewpDevice({ id: mockAlert.mewp_id });

      mewpDeviceRepository.findAll.mockResolvedValue([mockDevice]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].alertProperties.alertMessage).toMatchObject({
        'en-HK': 'N/A',
        'zh-HK': 'N/A',
        'zh-CN': 'N/A',
      });
    });

    it('should default notifyRecipient to N/A if not provided', async () => {
      const mockAlert = createMockMewpAlert({
        notify_recipient_name: undefined,
        notify_recipient_phone: undefined,
      });
      const mockDevice = createMockMewpDevice({ id: mockAlert.mewp_id });

      mewpDeviceRepository.findAll.mockResolvedValue([mockDevice]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].additionalProperties.notifyRecipient).toMatchObject({
        name: 'N/A',
        phone: 'N/A',
      });
    });

    it('should default notifyRecipient fields to N/A if partially provided', async () => {
      const mockAlert = createMockMewpAlert({
        notify_recipient_name: 'John',
        notify_recipient_phone: undefined,
      });
      const mockDevice = createMockMewpDevice({ id: mockAlert.mewp_id });

      mewpDeviceRepository.findAll.mockResolvedValue([mockDevice]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].additionalProperties.notifyRecipient).toMatchObject({
        name: 'John',
        phone: 'N/A',
      });
    });

    it('should convert timestamp from string to Date', async () => {
      const testDate = new Date('2025-10-01T10:25:30.000Z');
      const mockAlert = createMockMewpAlert({
        timestamp: testDate.toISOString() as any,
      });
      const mockDevice = createMockMewpDevice({ id: mockAlert.mewp_id });

      mewpDeviceRepository.findAll.mockResolvedValue([mockDevice]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].alertProperties.alertTime).toBe(testDate.toISOString());
    });

    it('should convert timestamp from Date object', async () => {
      const testDate = new Date('2025-10-01T10:25:30.000Z');
      const mockAlert = createMockMewpAlert({ timestamp: testDate });
      const mockDevice = createMockMewpDevice({ id: mockAlert.mewp_id });

      mewpDeviceRepository.findAll.mockResolvedValue([mockDevice]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].alertProperties.alertTime).toBe(testDate.toISOString());
    });

    it('should default timestamp to current time if invalid', async () => {
      const mockAlert = createMockMewpAlert({
        timestamp: null as any,
      });
      const mockDevice = createMockMewpDevice({ id: mockAlert.mewp_id });

      mewpDeviceRepository.findAll.mockResolvedValue([mockDevice]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].alertProperties.alertTime).toMatch(
        /^\d{4}-\d{2}-\d{2}T/,
      );
    });

    it('should map all alert types correctly', async () => {
      const mockDevice = createMockMewpDevice();

      const alertTypes = [
        MewpAlertType.LOW_BATTERY,
        MewpAlertType.OBSTACLES,
        MewpAlertType.STOP_AT_TOP,
        MewpAlertType.OTHERS,
      ];

      mewpDeviceRepository.findAll.mockResolvedValue([mockDevice]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      for (const alertType of alertTypes) {
        const mockAlert = createMockMewpAlert({ type: alertType });
        const result = await mapper.toAlert(mockAlert);

        expect(result[0].alertProperties.alertType).toBe(alertType);
      }
    });

    it('should map all alert levels correctly', async () => {
      const mockDevice = createMockMewpDevice();

      const alertLevels = [
        MewpAlertLevel.NOTIFICATION,
        MewpAlertLevel.MAJOR,
        MewpAlertLevel.CRITICAL,
      ];

      mewpDeviceRepository.findAll.mockResolvedValue([mockDevice]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      for (const alertLevel of alertLevels) {
        const mockAlert = createMockMewpAlert({ level: alertLevel });
        const result = await mapper.toAlert(mockAlert);

        expect(result[0].alertProperties.alertLevel).toBe(alertLevel);
      }
    });

    it('should map all alert statuses correctly', async () => {
      const mockDevice = createMockMewpDevice();

      const alertStatuses = [
        MewpAlertStatus.UNPROCESSED,
        MewpAlertStatus.PROCESSING,
        MewpAlertStatus.PROCESSED,
      ];

      mewpDeviceRepository.findAll.mockResolvedValue([mockDevice]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      for (const alertStatus of alertStatuses) {
        const mockAlert = createMockMewpAlert({ status: alertStatus });
        const result = await mapper.toAlert(mockAlert);

        expect(result[0].alertProperties.alertStatus).toBe(alertStatus);
      }
    });

    it('should handle multiple company codes', async () => {
      const mockDevice1 = createMockMewpDevice({
        id: 'device-1',
        company_code: 'XPC',
      });
      const mockDevice2 = createMockMewpDevice({
        id: 'device-2',
        company_code: 'YPC',
      });
      const mockAlerts = [
        createMockMewpAlert({ company_code: 'XPC', mewp_id: 'device-1' }),
        createMockMewpAlert({ company_code: 'YPC', mewp_id: 'device-2' }),
      ];

      mewpDeviceRepository.findAll.mockResolvedValue([
        mockDevice1,
        mockDevice2,
      ]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
        YPC: { siteId: 'YPC', cicSiteId: 456 },
      });

      const result = await mapper.toAlert(mockAlerts);

      expect(result).toHaveLength(2);
      expect(result[0].siteId).toBe('XPC');
      expect(result[0].cicSiteId).toBe(123);
      expect(result[1].siteId).toBe('YPC');
      expect(result[1].cicSiteId).toBe(456);
    });

    it('should log warning when device not found', async () => {
      const loggerSpy = jest.spyOn(mapper['logger'], 'warn');
      const mockAlert = createMockMewpAlert();

      mewpDeviceRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result).toHaveLength(0);
      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining('Device not found for alert'),
      );
    });

    it('should log warning when no alerts mapped successfully', async () => {
      const loggerSpy = jest.spyOn(mapper['logger'], 'warn');
      const mockAlerts = [
        createMockMewpAlert({ mewp_id: 'device-1' }),
        createMockMewpAlert({ mewp_id: 'device-2' }),
      ];

      mewpDeviceRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockAlerts);

      expect(result).toHaveLength(0);
      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining('No alerts mapped successfully'),
      );
    });
  });

  describe('toAlertUpdate', () => {
    it('should map single alert to McpAlertUpdate array', async () => {
      const mockAlert = createMockMewpAlert();
      const mockDevice = createMockMewpDevice({ id: mockAlert.mewp_id });

      mewpDeviceRepository.findAll.mockResolvedValue([mockDevice]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toAlertUpdate(mockAlert);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        category4S: CicDeviceCategory.MEWP,
        siteId: 'XPC',
        cicSiteId: 123,
        deviceSn: 'MW.MEWP-001',
      });
      expect(result[0].alertProperties.alertId).toBe(mockAlert.id);
      // pushAt should not be in update
      expect(result[0]).not.toHaveProperty('pushAt');
    });

    it('should map array of alerts to McpAlertUpdate array', async () => {
      const mockDevice1 = createMockMewpDevice({ id: 'device-1' });
      const mockDevice2 = createMockMewpDevice({ id: 'device-2' });
      const mockAlerts = [
        createMockMewpAlert({
          id: 'alert-1',
          mewp_id: 'device-1',
          device_id: 'DEV-001',
        }),
        createMockMewpAlert({
          id: 'alert-2',
          mewp_id: 'device-2',
          device_id: 'DEV-002',
        }),
      ];

      mewpDeviceRepository.findAll.mockResolvedValue([
        mockDevice1,
        mockDevice2,
      ]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlertUpdate(mockAlerts);

      expect(result).toHaveLength(2);
      expect(result[0].deviceSn).toBe('MW.DEV-001');
      expect(result[1].deviceSn).toBe('MW.DEV-002');
      expect(result[0]).not.toHaveProperty('pushAt');
      expect(result[1]).not.toHaveProperty('pushAt');
    });

    it('should use company_code as siteId if mapping not found', async () => {
      const mockAlert = createMockMewpAlert();
      const mockDevice = createMockMewpDevice({ id: mockAlert.mewp_id });

      mewpDeviceRepository.findAll.mockResolvedValue([mockDevice]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlertUpdate(mockAlert);

      expect(result[0].siteId).toBe('XPC');
      expect(result[0].cicSiteId).toBeUndefined();
    });
  });
});
