/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/sequelize';
import { PlantToolAlertMapper } from '../../mappers/plant-tool-alert.mapper';
import { CompanyService } from '../../../company/services/company.service';
import Inventory, { INVENTORY_STATUS } from '../../entities/inventory.entity';
import { InventoryAlertType } from '../../entities/inventory-alert.entity';
import { CicSoftwareCategory } from '../../../mcp/enums/software-category.enum';
import { ALERT_TYPE_MAP } from '../../constants';
import { AlertTypeCode } from '../../enums/alert-type-code.enum';
import {
  createMockInventoryAlert,
  createMockInventory,
  createFutureDate,
  createPastDate,
} from '../helpers/mock-factories';

describe('PlantToolAlertMapper', () => {
  let mapper: PlantToolAlertMapper;
  let inventoryRepository: jest.Mocked<typeof Inventory>;
  let companyService: jest.Mocked<CompanyService>;

  beforeEach(async () => {
    const mockInventoryRepository = {
      findAll: jest.fn(),
    };

    const mockCompanyService = {
      findAndMapCompanyCodeWithCicSiteId: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlantToolAlertMapper,
        {
          provide: getModelToken(Inventory),
          useValue: mockInventoryRepository,
        },
        {
          provide: CompanyService,
          useValue: mockCompanyService,
        },
      ],
    }).compile();

    mapper = module.get<PlantToolAlertMapper>(PlantToolAlertMapper);
    inventoryRepository = module.get(getModelToken(Inventory));
    companyService = module.get(CompanyService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('toAlert', () => {
    it('should map single alert to McpAlert array', async () => {
      const mockAlert = createMockInventoryAlert();
      const mockInventory = createMockInventory();

      inventoryRepository.findAll.mockResolvedValue([mockInventory]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        category4S: CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM,
        siteId: 'XPC',
        cicSiteId: 123,
        deviceSn: 'EQ-001',
      });
      expect(result[0].alertProperties.alertId).toBe('alert-123');
      expect(result[0].pushAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    });

    it('should map array of alerts to McpAlert array', async () => {
      const mockAlert1 = createMockInventoryAlert({
        id: 'alert-1',
        inventoryId: 'inv-1',
      });
      const mockAlert2 = createMockInventoryAlert({
        id: 'alert-2',
        inventoryId: 'inv-2',
      });
      const mockInventory1 = createMockInventory({ id: 'inv-1' });
      const mockInventory2 = createMockInventory({ id: 'inv-2' });

      inventoryRepository.findAll.mockResolvedValue([
        mockInventory1,
        mockInventory2,
      ]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toAlert([mockAlert1, mockAlert2]);

      expect(result).toHaveLength(2);
      expect(result[0].alertProperties.alertId).toBe('alert-1');
      expect(result[1].alertProperties.alertId).toBe('alert-2');
    });

    it('should filter out alerts with missing inventory', async () => {
      const mockAlert1 = createMockInventoryAlert({
        id: 'alert-1',
        inventoryId: 'inv-1',
      });
      const mockAlert2 = createMockInventoryAlert({
        id: 'alert-2',
        inventoryId: 'inv-2',
      });
      const mockInventory1 = createMockInventory({ id: 'inv-1' });

      inventoryRepository.findAll.mockResolvedValue([mockInventory1]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toAlert([mockAlert1, mockAlert2]);

      expect(result).toHaveLength(1);
      expect(result[0].alertProperties.alertId).toBe('alert-1');
    });

    it('should use company_code from alert if available', async () => {
      const mockAlert = createMockInventoryAlert({ company_code: 'ALERT-XPC' });
      const mockInventory = createMockInventory({ company_code: 'INV-XPC' });

      inventoryRepository.findAll.mockResolvedValue([mockInventory]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'ALERT-XPC': { siteId: 'ALERT-XPC', cicSiteId: 123 },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].siteId).toBe('ALERT-XPC');
    });

    it('should use company_code from inventory if alert does not have it', async () => {
      const mockAlert = createMockInventoryAlert({ company_code: undefined });
      const mockInventory = createMockInventory({ company_code: 'INV-XPC' });

      inventoryRepository.findAll.mockResolvedValue([mockInventory]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'INV-XPC': { siteId: 'INV-XPC', cicSiteId: 123 },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].siteId).toBe('INV-XPC');
    });

    it('should use equipmentId from alert if available', async () => {
      const mockAlert = createMockInventoryAlert({
        equipmentId: 'ALERT-EQ-001',
      });
      const mockInventory = createMockInventory({ equipmentId: 'INV-EQ-001' });

      inventoryRepository.findAll.mockResolvedValue([mockInventory]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].deviceSn).toBe('ALERT-EQ-001');
    });

    it('should use equipmentId from inventory if alert does not have it', async () => {
      const mockAlert = createMockInventoryAlert({ equipmentId: undefined });
      const mockInventory = createMockInventory({ equipmentId: 'INV-EQ-001' });

      inventoryRepository.findAll.mockResolvedValue([mockInventory]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].deviceSn).toBe('INV-EQ-001');
    });
  });

  describe('Alert Type Mapping', () => {
    describe('reminder -> check-reminders', () => {
      it('should map reminder to check-reminders when cert_to is in future', async () => {
        const futureDate = createFutureDate(30);

        const mockAlert = createMockInventoryAlert({
          alert_type: InventoryAlertType.REMINDER,
          cert_to: futureDate,
        });
        const mockInventory = createMockInventory({
          cert_to: futureDate,
          last_maintenance_date: new Date(), // Recent maintenance
          status: INVENTORY_STATUS.CHECKING_REQUIRED,
        });

        inventoryRepository.findAll.mockResolvedValue([mockInventory]);
        companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
          XPC: { siteId: 'XPC' },
        });

        const result = await mapper.toAlert(mockAlert);

        expect(result[0].alertProperties.alertType).toBe(
          AlertTypeCode.CHECK_REMINDERS,
        );
      });

      it('should map reminder to check-reminders when last_maintenance_date is within 90 days', async () => {
        const futureDate = createFutureDate(30);
        const recentMaintenance = createPastDate(30);

        const mockAlert = createMockInventoryAlert({
          alert_type: InventoryAlertType.REMINDER,
          cert_to: futureDate,
        });
        const mockInventory = createMockInventory({
          cert_to: futureDate,
          last_maintenance_date: recentMaintenance,
          status: INVENTORY_STATUS.CHECKING_REQUIRED,
        });

        inventoryRepository.findAll.mockResolvedValue([mockInventory]);
        companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
          XPC: { siteId: 'XPC' },
        });

        const result = await mapper.toAlert(mockAlert);

        expect(result[0].alertProperties.alertType).toBe(
          AlertTypeCode.CHECK_REMINDERS,
        );
      });
    });

    describe('reminder -> failure-inspect-on-time', () => {
      it('should map reminder to failure-inspect-on-time when cert_to has passed', async () => {
        const pastDate = createPastDate(10);

        const mockAlert = createMockInventoryAlert({
          alert_type: InventoryAlertType.REMINDER,
          cert_to: pastDate,
        });
        const mockInventory = createMockInventory({
          cert_to: pastDate,
          status: INVENTORY_STATUS.CHECKING_REQUIRED,
        });

        inventoryRepository.findAll.mockResolvedValue([mockInventory]);
        companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
          XPC: { siteId: 'XPC' },
        });

        const result = await mapper.toAlert(mockAlert);

        expect(result[0].alertProperties.alertType).toBe(
          AlertTypeCode.FAILURE_INSPECT_ON_TIME,
        );
      });

      it('should map reminder to failure-inspect-on-time when last_maintenance_date is over 90 days ago', async () => {
        const oldMaintenance = createPastDate(100);

        const mockAlert = createMockInventoryAlert({
          alert_type: InventoryAlertType.REMINDER,
        });
        const mockInventory = createMockInventory({
          last_maintenance_date: oldMaintenance,
          status: INVENTORY_STATUS.CHECKING_REQUIRED,
        });

        inventoryRepository.findAll.mockResolvedValue([mockInventory]);
        companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
          XPC: { siteId: 'XPC' },
        });

        const result = await mapper.toAlert(mockAlert);

        expect(result[0].alertProperties.alertType).toBe(
          AlertTypeCode.FAILURE_INSPECT_ON_TIME,
        );
      });

      it('should map reminder to failure-inspect-on-time when inventory status is EXPIRED', async () => {
        const mockAlert = createMockInventoryAlert({
          alert_type: InventoryAlertType.REMINDER,
        });
        const mockInventory = createMockInventory({
          status: INVENTORY_STATUS.EXPIRED,
        });

        inventoryRepository.findAll.mockResolvedValue([mockInventory]);
        companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
          XPC: { siteId: 'XPC' },
        });

        const result = await mapper.toAlert(mockAlert);

        expect(result[0].alertProperties.alertType).toBe(
          AlertTypeCode.FAILURE_INSPECT_ON_TIME,
        );
      });

      it('should prioritize cert_to expiration over maintenance date', async () => {
        const pastDate = createPastDate(10);
        const recentMaintenance = createPastDate(30);

        const mockAlert = createMockInventoryAlert({
          alert_type: InventoryAlertType.REMINDER,
          cert_to: pastDate,
        });
        const mockInventory = createMockInventory({
          cert_to: pastDate,
          last_maintenance_date: recentMaintenance,
          status: INVENTORY_STATUS.CHECKING_REQUIRED,
        });

        inventoryRepository.findAll.mockResolvedValue([mockInventory]);
        companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
          XPC: { siteId: 'XPC' },
        });

        const result = await mapper.toAlert(mockAlert);

        expect(result[0].alertProperties.alertType).toBe(
          AlertTypeCode.FAILURE_INSPECT_ON_TIME,
        );
      });

      it('should prioritize maintenance date over status when cert_to is not expired', async () => {
        const futureDate = createFutureDate(30);
        const oldMaintenance = createPastDate(100);

        const mockAlert = createMockInventoryAlert({
          alert_type: InventoryAlertType.REMINDER,
          cert_to: futureDate,
        });
        const mockInventory = createMockInventory({
          cert_to: futureDate,
          last_maintenance_date: oldMaintenance,
          status: INVENTORY_STATUS.CHECKING_REQUIRED,
        });

        inventoryRepository.findAll.mockResolvedValue([mockInventory]);
        companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
          XPC: { siteId: 'XPC' },
        });

        const result = await mapper.toAlert(mockAlert);

        expect(result[0].alertProperties.alertType).toBe(
          AlertTypeCode.FAILURE_INSPECT_ON_TIME,
        );
      });
    });

    describe('expired -> certificate-expiration', () => {
      it('should map expired to certificate-expiration', async () => {
        const mockAlert = createMockInventoryAlert({
          alert_type: InventoryAlertType.EXPIRED,
        });
        const mockInventory = createMockInventory();

        inventoryRepository.findAll.mockResolvedValue([mockInventory]);
        companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
          XPC: { siteId: 'XPC' },
        });

        const result = await mapper.toAlert(mockAlert);

        expect(result[0].alertProperties.alertType).toBe(
          AlertTypeCode.CERTIFICATE_EXPIRATION,
        );
      });
    });

    describe('unknown -> others', () => {
      it('should map unknown alert_type to others', async () => {
        const mockAlert = createMockInventoryAlert({
          alert_type: 'unknown' as InventoryAlertType,
        });
        const mockInventory = createMockInventory();

        inventoryRepository.findAll.mockResolvedValue([mockInventory]);
        companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
          XPC: { siteId: 'XPC' },
        });

        const result = await mapper.toAlert(mockAlert);

        expect(result[0].alertProperties.alertType).toBe(AlertTypeCode.OTHERS);
      });
    });
  });

  describe('Alert Message Mapping', () => {
    it('should use multilingual JSON message if message is valid JSON', async () => {
      const multilingualMessage = {
        'en-HK': 'English message',
        'zh-HK': '繁體中文訊息',
        'zh-CN': '简体中文消息',
      };

      const mockAlert = createMockInventoryAlert({
        message: JSON.stringify(multilingualMessage),
      });
      const mockInventory = createMockInventory();

      inventoryRepository.findAll.mockResolvedValue([mockInventory]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].alertProperties.alertMessage).toEqual(
        multilingualMessage,
      );
    });

    it('should convert single language message to multilingual with N/A for missing languages', async () => {
      const mockAlert = createMockInventoryAlert({
        message: 'English only message',
      });
      const mockInventory = createMockInventory();

      inventoryRepository.findAll.mockResolvedValue([mockInventory]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].alertProperties.alertMessage).toEqual({
        'en-HK': 'English only message',
        'zh-HK': 'N/A',
        'zh-CN': 'N/A',
      });
    });

    it('should use ALERT_TYPE_MAP when message is empty', async () => {
      const mockAlert = createMockInventoryAlert({
        message: '',
        alert_type: InventoryAlertType.EXPIRED,
      });
      const mockInventory = createMockInventory();

      inventoryRepository.findAll.mockResolvedValue([mockInventory]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].alertProperties.alertMessage).toEqual(
        ALERT_TYPE_MAP[AlertTypeCode.CERTIFICATE_EXPIRATION],
      );
    });

    it('should use ALERT_TYPE_MAP when message is null', async () => {
      const futureDate = createFutureDate(30);

      const mockAlert = createMockInventoryAlert({
        message: null as unknown as string,
        alert_type: InventoryAlertType.REMINDER,
        cert_to: futureDate,
      });
      const mockInventory = createMockInventory({
        cert_to: futureDate,
        last_maintenance_date: new Date(), // Recent maintenance to ensure check-reminders
        status: INVENTORY_STATUS.CHECKING_REQUIRED,
      });

      inventoryRepository.findAll.mockResolvedValue([mockInventory]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].alertProperties.alertType).toBe('check-reminders');
      expect(result[0].alertProperties.alertMessage).toEqual(
        ALERT_TYPE_MAP[AlertTypeCode.CHECK_REMINDERS],
      );
    });

    it('should handle invalid JSON message gracefully', async () => {
      const mockAlert = createMockInventoryAlert({
        message: 'Invalid JSON {',
      });
      const mockInventory = createMockInventory();

      inventoryRepository.findAll.mockResolvedValue([mockInventory]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].alertProperties.alertMessage).toEqual({
        'en-HK': 'Invalid JSON {',
        'zh-HK': 'N/A',
        'zh-CN': 'N/A',
      });
    });

    it('should handle JSON message without required multilingual fields', async () => {
      const invalidMultilingual = {
        'en-HK': 'English only',
        // Missing zh-HK and zh-CN
      };

      const mockAlert = createMockInventoryAlert({
        message: JSON.stringify(invalidMultilingual),
      });
      const mockInventory = createMockInventory();

      inventoryRepository.findAll.mockResolvedValue([mockInventory]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].alertProperties.alertMessage).toEqual({
        'en-HK': JSON.stringify(invalidMultilingual),
        'zh-HK': 'N/A',
        'zh-CN': 'N/A',
      });
    });
  });

  describe('Alert Status Mapping', () => {
    it('should default alertStatus to 0 (Unprocessed)', async () => {
      const mockAlert = createMockInventoryAlert({
        status: INVENTORY_STATUS.CHECKING_REQUIRED,
      });
      const mockInventory = createMockInventory();

      inventoryRepository.findAll.mockResolvedValue([mockInventory]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].alertProperties.alertStatus).toBe(0);
    });

    it('should default alertStatus to 0 regardless of inventory status', async () => {
      const mockAlert = createMockInventoryAlert({
        status: INVENTORY_STATUS.EXPIRED,
      });
      const mockInventory = createMockInventory({
        status: INVENTORY_STATUS.EXPIRED,
      });

      inventoryRepository.findAll.mockResolvedValue([mockInventory]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].alertProperties.alertStatus).toBe(0);
    });
  });

  describe('Alert Time Mapping', () => {
    it('should use created_at Date object as alertTime', async () => {
      const createdDate = new Date('2024-01-15T10:30:00Z');
      const mockAlert = createMockInventoryAlert({
        created_at: createdDate,
      });
      const mockInventory = createMockInventory();

      inventoryRepository.findAll.mockResolvedValue([mockInventory]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].alertProperties.alertTime).toBe(
        createdDate.toISOString(),
      );
    });

    it('should convert created_at string to Date for alertTime', async () => {
      const dateString = '2024-01-15T10:30:00Z';
      const mockAlert = createMockInventoryAlert({
        created_at: dateString as unknown as Date,
      });
      const mockInventory = createMockInventory();

      inventoryRepository.findAll.mockResolvedValue([mockInventory]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].alertProperties.alertTime).toBe(
        new Date(dateString).toISOString(),
      );
    });

    it('should use current date if created_at is missing', async () => {
      const mockAlert = createMockInventoryAlert({
        created_at: null as unknown as Date,
      });
      const mockInventory = createMockInventory();

      inventoryRepository.findAll.mockResolvedValue([mockInventory]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const before = new Date();
      const result = await mapper.toAlert(mockAlert);
      const after = new Date();

      const alertTime = new Date(result[0].alertProperties.alertTime);
      expect(alertTime.getTime()).toBeGreaterThanOrEqual(before.getTime());
      expect(alertTime.getTime()).toBeLessThanOrEqual(after.getTime());
    });
  });

  describe('Additional Properties', () => {
    it('should include notifyRecipient with N/A values', async () => {
      const mockAlert = createMockInventoryAlert();
      const mockInventory = createMockInventory();

      inventoryRepository.findAll.mockResolvedValue([mockInventory]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlert(mockAlert);

      expect(result[0].additionalProperties).toEqual({
        notifyRecipient: {
          name: 'N/A',
          phone: 'N/A',
        },
      });
    });
  });

  describe('toAlertUpdate', () => {
    it('should return same structure as toAlert', async () => {
      const mockAlert = createMockInventoryAlert();
      const mockInventory = createMockInventory();

      inventoryRepository.findAll.mockResolvedValue([mockInventory]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toAlertUpdate(mockAlert);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        category4S: CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM,
        siteId: 'XPC',
        cicSiteId: 123,
        deviceSn: 'EQ-001',
      });
      expect(result[0].alertProperties.alertId).toBe('alert-123');
    });

    it('should filter out alerts with missing inventory', async () => {
      const mockAlert1 = createMockInventoryAlert({
        id: 'alert-1',
        inventoryId: 'inv-1',
      });
      const mockAlert2 = createMockInventoryAlert({
        id: 'alert-2',
        inventoryId: 'inv-2',
      });
      const mockInventory1 = createMockInventory({ id: 'inv-1' });

      inventoryRepository.findAll.mockResolvedValue([mockInventory1]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toAlertUpdate([mockAlert1, mockAlert2]);

      expect(result).toHaveLength(1);
      expect(result[0].alertProperties.alertId).toBe('alert-1');
    });
  });
});
