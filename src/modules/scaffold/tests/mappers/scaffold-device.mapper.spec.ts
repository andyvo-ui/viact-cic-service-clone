/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { ScaffoldDeviceMapper } from '../../mappers/scaffold-device.mapper';
import { CompanyService } from '../../../company/services/company.service';
import { CicDeviceCategory } from '../../../mcp/enums/device-category.enum';
import { ScaffoldDeviceType } from '../../enums/ScaffoldDeviceType';
import { ScaffoldDeviceStatus } from '../../enums/ScaffoldDeviceStatus';
import { createMockScaffoldDevice } from '../helpers/mock-factories';

describe('ScaffoldDeviceMapper', () => {
  let mapper: ScaffoldDeviceMapper;
  let companyService: jest.Mocked<CompanyService>;

  beforeEach(async () => {
    const mockCompanyService = {
      findAndMapCompanyCodeWithCicSiteId: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ScaffoldDeviceMapper,
        {
          provide: CompanyService,
          useValue: mockCompanyService,
        },
      ],
    }).compile();

    mapper = module.get<ScaffoldDeviceMapper>(ScaffoldDeviceMapper);
    companyService = module.get(CompanyService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('toCreate', () => {
    it('should map single device to McpDevice array', async () => {
      const mockDevice = createMockScaffoldDevice();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toCreate(mockDevice);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        category4S: CicDeviceCategory.SCAFFOLD_COUPLER,
        siteId: 'XPC',
        cicSiteId: 123,
      });
      expect(result[0].deviceProperties.deviceSn).toBe('SC.34cdb08fab3a');
      expect(result[0].deviceProperties.deviceName).toBe('Scaffold Device 1');
      expect(result[0].deviceProperties.deviceType).toBe(
        ScaffoldDeviceType.UNKNOWN,
      );
      expect(result[0].deviceProperties.direction).toBe('N/A');
      expect(result[0].deviceProperties.expirationTime).toBe(
        '1970-01-01T00:00:00Z',
      );
      expect(result[0].additionalProperties.locationDesc).toBe('1號連牆器');
      expect(result[0].additionalProperties.remark).toBe('N/A');
      expect(result[0].pushAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      // deviceSn should not be at top level
      expect(result[0]).not.toHaveProperty('deviceSn');
    });

    it('should map array of devices to McpDevice array', async () => {
      const mockDevices = [
        createMockScaffoldDevice({ id: 'device-1', device_id: 'DEV-001' }),
        createMockScaffoldDevice({ id: 'device-2', device_id: 'DEV-002' }),
      ];

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toCreate(mockDevices);

      expect(result).toHaveLength(2);
      expect(result[0].deviceProperties.deviceSn).toBe('SC.DEV-001');
      expect(result[1].deviceProperties.deviceSn).toBe('SC.DEV-002');
    });

    it('should use company_code as siteId if mapping not found', async () => {
      const mockDevice = createMockScaffoldDevice();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(mockDevice);

      expect(result[0].siteId).toBe('XPC');
      expect(result[0].cicSiteId).toBeUndefined();
    });

    it('should default deviceName to N/A if empty', async () => {
      const mockDevice = createMockScaffoldDevice({ name: '' });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockDevice);

      expect(result[0].deviceProperties.deviceName).toBe('N/A');
    });

    it('should default deviceName to N/A if undefined', async () => {
      const mockDevice = createMockScaffoldDevice({ name: undefined });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockDevice);

      expect(result[0].deviceProperties.deviceName).toBe('N/A');
    });

    it('should trim deviceName whitespace', async () => {
      const mockDevice = createMockScaffoldDevice({ name: '  Test Device  ' });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockDevice);

      expect(result[0].deviceProperties.deviceName).toBe('Test Device');
    });

    it('should default locationDesc to N/A if location is empty', async () => {
      const mockDevice = createMockScaffoldDevice({ location: '' });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockDevice);

      expect(result[0].additionalProperties.locationDesc).toBe('N/A');
    });

    it('should default locationDesc to N/A if location is undefined', async () => {
      const mockDevice = createMockScaffoldDevice({ location: undefined });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockDevice);

      expect(result[0].additionalProperties.locationDesc).toBe('N/A');
    });

    it('should trim locationDesc whitespace', async () => {
      const mockDevice = createMockScaffoldDevice({
        location: '  Test Location  ',
      });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockDevice);

      expect(result[0].additionalProperties.locationDesc).toBe('Test Location');
    });

    it('should always set remark to N/A', async () => {
      const mockDevice = createMockScaffoldDevice();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockDevice);

      expect(result[0].additionalProperties.remark).toBe('N/A');
    });

    it('should handle multiple company codes', async () => {
      const mockDevices = [
        createMockScaffoldDevice({ company_code: 'XPC' }),
        createMockScaffoldDevice({ company_code: 'YPC', device_id: 'DEV-002' }),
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
      const mockDevice = createMockScaffoldDevice();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toUpdate(mockDevice);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        category4S: CicDeviceCategory.SCAFFOLD_COUPLER,
        siteId: 'XPC',
        cicSiteId: 123,
      });
      expect(result[0].deviceProperties.deviceSn).toBe('SC.34cdb08fab3a');
      // deviceSn should not be at top level
      expect(result[0]).not.toHaveProperty('deviceSn');
    });

    it('should map array of devices to McpDeviceUpdate array', async () => {
      const mockDevices = [
        createMockScaffoldDevice({ id: 'device-1', device_id: 'DEV-001' }),
        createMockScaffoldDevice({ id: 'device-2', device_id: 'DEV-002' }),
      ];

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toUpdate(mockDevices);

      expect(result).toHaveLength(2);
      expect(result[0].deviceProperties.deviceSn).toBe('SC.DEV-001');
      expect(result[1].deviceProperties.deviceSn).toBe('SC.DEV-002');
    });

    it('should use company_code as siteId if mapping not found', async () => {
      const mockDevice = createMockScaffoldDevice();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toUpdate(mockDevice);

      expect(result[0].siteId).toBe('XPC');
      expect(result[0].cicSiteId).toBeUndefined();
    });
  });

  describe('toDelete', () => {
    it('should map single device to McpDeviceDelete array', async () => {
      const mockDevice = createMockScaffoldDevice();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toDelete(mockDevice);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        category4S: CicDeviceCategory.SCAFFOLD_COUPLER,
        siteId: 'XPC',
        cicSiteId: 123,
        deviceSn: 'SC.34cdb08fab3a',
      });
    });

    it('should map array of devices to McpDeviceDelete array', async () => {
      const mockDevices = [
        createMockScaffoldDevice({ id: 'device-1', device_id: 'DEV-001' }),
        createMockScaffoldDevice({ id: 'device-2', device_id: 'DEV-002' }),
      ];

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toDelete(mockDevices);

      expect(result).toHaveLength(2);
      expect(result[0].deviceSn).toBe('SC.DEV-001');
      expect(result[1].deviceSn).toBe('SC.DEV-002');
    });

    it('should use company_code as siteId if mapping not found', async () => {
      const mockDevice = createMockScaffoldDevice();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toDelete(mockDevice);

      expect(result[0].siteId).toBe('XPC');
      expect(result[0].cicSiteId).toBeUndefined();
    });

    it('should handle multiple company codes', async () => {
      const mockDevices = [
        createMockScaffoldDevice({ company_code: 'XPC' }),
        createMockScaffoldDevice({ company_code: 'YPC', device_id: 'DEV-002' }),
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
