/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { MewpDeviceMapper } from '../../mappers/mewp-device.mapper';
import { CompanyService } from '../../../company/services/company.service';
import { CicDeviceCategory } from '../../../mcp/enums/device-category.enum';
import { createMockMewpDevice } from '../helpers/mock-factories';

describe('MewpDeviceMapper', () => {
  let mapper: MewpDeviceMapper;
  let companyService: jest.Mocked<CompanyService>;

  beforeEach(async () => {
    const mockCompanyService = {
      findAndMapCompanyCodeWithCicSiteId: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MewpDeviceMapper,
        {
          provide: CompanyService,
          useValue: mockCompanyService,
        },
      ],
    }).compile();

    mapper = module.get<MewpDeviceMapper>(MewpDeviceMapper);
    companyService = module.get(CompanyService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('toCreate', () => {
    it('should map single device to McpDevice array', async () => {
      const mockDevice = createMockMewpDevice();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toCreate(mockDevice);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        category4S: CicDeviceCategory.MEWP,
        siteId: 'XPC',
        cicSiteId: 123,
      });
      expect(result[0].deviceProperties.deviceSn).toBe('MW.MEWP-001');
      expect(result[0].deviceProperties.deviceName).toBe('MEWP Monitor 1');
      expect(result[0].additionalProperties.remark).toBe('In use');
      expect(result[0].pushAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      // deviceSn should not be at top level
      expect(result[0]).not.toHaveProperty('deviceSn');
    });

    it('should map array of devices to McpDevice array', async () => {
      const mockDevices = [
        createMockMewpDevice({ id: 'device-1', device_id: 'DEV-001' }),
        createMockMewpDevice({ id: 'device-2', device_id: 'DEV-002' }),
      ];

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toCreate(mockDevices);

      expect(result).toHaveLength(2);
      expect(result[0].deviceProperties.deviceSn).toBe('MW.DEV-001');
      expect(result[1].deviceProperties.deviceSn).toBe('MW.DEV-002');
    });

    it('should use company_code as siteId if mapping not found', async () => {
      const mockDevice = createMockMewpDevice();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(mockDevice);

      expect(result[0].siteId).toBe('XPC');
      expect(result[0].cicSiteId).toBeUndefined();
    });

    it('should default deviceName to N/A if empty', async () => {
      const mockDevice = createMockMewpDevice({ name: '' });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockDevice);

      expect(result[0].deviceProperties.deviceName).toBe('N/A');
    });

    it('should default deviceName to N/A if undefined', async () => {
      const mockDevice = createMockMewpDevice({ name: undefined });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockDevice);

      expect(result[0].deviceProperties.deviceName).toBe('N/A');
    });

    it('should trim deviceName whitespace', async () => {
      const mockDevice = createMockMewpDevice({ name: '  Test Device  ' });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockDevice);

      expect(result[0].deviceProperties.deviceName).toBe('Test Device');
    });

    it('should default remark to N/A if empty', async () => {
      const mockDevice = createMockMewpDevice({ remark: '' });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockDevice);

      expect(result[0].additionalProperties.remark).toBe('N/A');
    });

    it('should default remark to N/A if undefined', async () => {
      const mockDevice = createMockMewpDevice({ remark: undefined });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockDevice);

      expect(result[0].additionalProperties.remark).toBe('N/A');
    });

    it('should trim remark whitespace', async () => {
      const mockDevice = createMockMewpDevice({ remark: '  Test Remark  ' });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockDevice);

      expect(result[0].additionalProperties.remark).toBe('Test Remark');
    });

    it('should handle multiple company codes', async () => {
      const mockDevices = [
        createMockMewpDevice({ company_code: 'XPC' }),
        createMockMewpDevice({ company_code: 'YPC', device_id: 'DEV-002' }),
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
  });

  describe('toUpdate', () => {
    it('should map single device to McpDeviceUpdate array', async () => {
      const mockDevice = createMockMewpDevice({
        name: 'Updated Device',
      });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toUpdate(mockDevice);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        category4S: CicDeviceCategory.MEWP,
        siteId: 'XPC',
        cicSiteId: 123,
      });
      expect(result[0].deviceProperties.deviceSn).toBe('MW.MEWP-001');
      expect(result[0].deviceProperties.deviceName).toBe('Updated Device');
      // deviceSn should not be at top level
      expect(result[0]).not.toHaveProperty('deviceSn');
    });

    it('should map array of devices to McpDeviceUpdate array', async () => {
      const mockDevices = [
        createMockMewpDevice({ id: 'device-1', device_id: 'DEV-001' }),
        createMockMewpDevice({ id: 'device-2', device_id: 'DEV-002' }),
      ];

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toUpdate(mockDevices);

      expect(result).toHaveLength(2);
      expect(result[0].deviceProperties.deviceSn).toBe('MW.DEV-001');
      expect(result[1].deviceProperties.deviceSn).toBe('MW.DEV-002');
    });

    it('should use company_code as siteId if mapping not found', async () => {
      const mockDevice = createMockMewpDevice();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toUpdate(mockDevice);

      expect(result[0].siteId).toBe('XPC');
      expect(result[0].cicSiteId).toBeUndefined();
    });
  });

  describe('toDelete', () => {
    it('should map single device to McpDeviceDelete array', async () => {
      const mockDevice = createMockMewpDevice();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toDelete(mockDevice);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        category4S: CicDeviceCategory.MEWP,
        siteId: 'XPC',
        cicSiteId: 123,
        deviceSn: 'MW.MEWP-001',
      });
    });

    it('should map array of devices to McpDeviceDelete array', async () => {
      const mockDevices = [
        createMockMewpDevice({ id: 'device-1', device_id: 'DEV-001' }),
        createMockMewpDevice({ id: 'device-2', device_id: 'DEV-002' }),
      ];

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toDelete(mockDevices);

      expect(result).toHaveLength(2);
      expect(result[0].deviceSn).toBe('MW.DEV-001');
      expect(result[1].deviceSn).toBe('MW.DEV-002');
    });

    it('should use company_code as siteId if mapping not found', async () => {
      const mockDevice = createMockMewpDevice();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toDelete(mockDevice);

      expect(result[0].siteId).toBe('XPC');
      expect(result[0].cicSiteId).toBeUndefined();
    });

    it('should handle multiple company codes', async () => {
      const mockDevices = [
        createMockMewpDevice({ company_code: 'XPC' }),
        createMockMewpDevice({ company_code: 'YPC', device_id: 'DEV-002' }),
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
  });
});
