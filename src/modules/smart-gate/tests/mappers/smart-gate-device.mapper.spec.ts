/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { SmartGateDeviceMapper } from '../../mappers/smart-gate-device.mapper';
import { CompanyService } from '../../../company/services/company.service';
import { CicDeviceCategory } from '../../../mcp/enums/device-category.enum';
import { createMockSmartGateDevice } from '../helpers/mock-factories';
import { ObjectMapping } from 'src/database/models/object-mapping.model';

describe('SmartGateDeviceMapper', () => {
  let mapper: SmartGateDeviceMapper;
  let companyService: jest.Mocked<CompanyService>;

  beforeEach(async () => {
    const mockCompanyService = {
      findAndMapCompanyCodeWithCicSiteId: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SmartGateDeviceMapper,
        {
          provide: CompanyService,
          useValue: mockCompanyService,
        },
      ],
    }).compile();

    mapper = module.get<SmartGateDeviceMapper>(SmartGateDeviceMapper);
    companyService = module.get(CompanyService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('toCreate', () => {
    it('should map single device to McpDevice array', async () => {
      const mockDevice = createMockSmartGateDevice();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toCreate(mockDevice);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        category4S: CicDeviceCategory.OTHERS, // Smart gate uses OTHERS category
        siteId: 'XPC',
        cicSiteId: 123,
      });
      expect(result[0].deviceProperties.deviceSn).toBe('SG.123456789012345');
      expect(result[0].deviceProperties.deviceName).toBe('Smart Gate Device 1');
      expect(result[0].deviceProperties.locationType).toBe(1); // GPS
      expect(result[0].deviceProperties.longitude).toBe('114.1694');
      expect(result[0].deviceProperties.latitude).toBe('22.3193');
      expect(result[0].pushAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    });

    it('should map array of devices to McpDevice array', async () => {
      const mockDevices = [
        createMockSmartGateDevice({ id: 'device-1', imei: 'IMEI-001' }),
        createMockSmartGateDevice({ id: 'device-2', imei: 'IMEI-002' }),
      ];

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toCreate(mockDevices);

      expect(result).toHaveLength(2);
      expect(result[0].deviceProperties.deviceSn).toBe('SG.IMEI-001');
      expect(result[1].deviceProperties.deviceSn).toBe('SG.IMEI-002');
    });

    it('should use company_code as siteId if mapping not found', async () => {
      const mockDevice = createMockSmartGateDevice();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(mockDevice);

      expect(result[0].siteId).toBe('XPC');
      expect(result[0].cicSiteId).toBeUndefined();
    });

    it('should default longitude and latitude to empty string if object_mapping not available', async () => {
      const mockDevice = createMockSmartGateDevice({
        object_mapping: undefined,
      });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockDevice);

      expect(result[0].deviceProperties.longitude).toBe('');
      expect(result[0].deviceProperties.latitude).toBe('');
    });

    it('should convert longitude and latitude to string from object_mapping', async () => {
      const mockDevice = createMockSmartGateDevice({
        object_mapping: {
          longitude: 114.2,
          latitude: 22.3,
        } as unknown as ObjectMapping,
      });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockDevice);

      expect(result[0].deviceProperties.longitude).toBe('114.2');
      expect(result[0].deviceProperties.latitude).toBe('22.3');
    });

    it('should handle device without name', async () => {
      const mockDevice = createMockSmartGateDevice({ name: undefined });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockDevice);

      expect(result[0].deviceProperties.deviceName).toBeUndefined();
    });

    it('should handle multiple company codes', async () => {
      const mockDevices = [
        createMockSmartGateDevice({ company_code: 'XPC' }),
        createMockSmartGateDevice({ company_code: 'YPC', imei: 'IMEI-002' }),
      ];

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
        YPC: { siteId: 'YPC', cicSiteId: 456 },
      });

      const result = await mapper.toCreate(mockDevices);

      expect(result).toHaveLength(2);
      expect(result[0].siteId).toBe('XPC');
      expect(result[0].cicSiteId).toBe(123);
      expect(result[1].siteId).toBe('YPC');
      expect(result[1].cicSiteId).toBe(456);
    });

    it('should always set category4S to OTHERS', async () => {
      const mockDevice = createMockSmartGateDevice();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockDevice);

      expect(result[0].category4S).toBe(CicDeviceCategory.OTHERS);
    });

    it('should always set locationType to 1 (GPS)', async () => {
      const mockDevice = createMockSmartGateDevice();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockDevice);

      expect(result[0].deviceProperties.locationType).toBe(1);
    });
  });

  describe('toUpdate', () => {
    it('should map single device to McpDeviceUpdate array', async () => {
      const mockDevice = createMockSmartGateDevice({
        name: 'Updated Device',
      });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toUpdate(mockDevice);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        category4S: CicDeviceCategory.OTHERS,
        siteId: 'XPC',
        cicSiteId: 123,
      });
      expect(result[0].deviceProperties.deviceSn).toBe('SG.123456789012345');
      expect(result[0].deviceProperties.deviceName).toBe('Updated Device');
    });

    it('should map array of devices to McpDeviceUpdate array', async () => {
      const mockDevices = [
        createMockSmartGateDevice({ id: 'device-1', imei: 'IMEI-001' }),
        createMockSmartGateDevice({ id: 'device-2', imei: 'IMEI-002' }),
      ];

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toUpdate(mockDevices);

      expect(result).toHaveLength(2);
      expect(result[0].deviceProperties.deviceSn).toBe('SG.IMEI-001');
      expect(result[1].deviceProperties.deviceSn).toBe('SG.IMEI-002');
    });

    it('should use company_code as siteId if mapping not found', async () => {
      const mockDevice = createMockSmartGateDevice();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toUpdate(mockDevice);

      expect(result[0].siteId).toBe('XPC');
      expect(result[0].cicSiteId).toBeUndefined();
    });
  });

  describe('toDelete', () => {
    it('should map single device to McpDeviceDelete array', async () => {
      const mockDevice = createMockSmartGateDevice();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toDelete(mockDevice);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        category4S: CicDeviceCategory.OTHERS,
        siteId: 'XPC',
        cicSiteId: 123,
        deviceSn: 'SG.123456789012345',
      });
    });

    it('should map array of devices to McpDeviceDelete array', async () => {
      const mockDevices = [
        createMockSmartGateDevice({ id: 'device-1', imei: 'IMEI-001' }),
        createMockSmartGateDevice({ id: 'device-2', imei: 'IMEI-002' }),
      ];

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toDelete(mockDevices);

      expect(result).toHaveLength(2);
      expect(result[0].deviceSn).toBe('SG.IMEI-001');
      expect(result[1].deviceSn).toBe('SG.IMEI-002');
    });

    it('should use company_code as siteId if mapping not found', async () => {
      const mockDevice = createMockSmartGateDevice();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toDelete(mockDevice);

      expect(result[0].siteId).toBe('XPC');
      expect(result[0].cicSiteId).toBeUndefined();
    });

    it('should handle multiple company codes', async () => {
      const mockDevices = [
        createMockSmartGateDevice({ company_code: 'XPC' }),
        createMockSmartGateDevice({ company_code: 'YPC', imei: 'IMEI-002' }),
      ];

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
        YPC: { siteId: 'YPC', cicSiteId: 456 },
      });

      const result = await mapper.toDelete(mockDevices);

      expect(result).toHaveLength(2);
      expect(result[0].siteId).toBe('XPC');
      expect(result[0].cicSiteId).toBe(123);
      expect(result[1].siteId).toBe('YPC');
      expect(result[1].cicSiteId).toBe(456);
    });

    it('should always set category4S to OTHERS', async () => {
      const mockDevice = createMockSmartGateDevice();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toDelete(mockDevice);

      expect(result[0].category4S).toBe(CicDeviceCategory.OTHERS);
    });
  });
});
