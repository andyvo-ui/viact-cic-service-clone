import { Test, TestingModule } from '@nestjs/testing';
import { SmartLockDeviceMapper } from '../mappers/smart-lock-device.mapper';
import { CompanyService } from '../../company/services/company.service';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import {
  SmartLockType,
  DeviceStatus,
  LocationType,
} from '../constants/hardware-platforms.const';
import { SmartLockDeviceInfo } from '../entities/smart_lock_device_info.entity';

/* eslint-disable @typescript-eslint/unbound-method */
describe('SmartLockDeviceMapper', () => {
  let mapper: SmartLockDeviceMapper;
  let companyService: jest.Mocked<CompanyService>;

  const baseDevice: Partial<SmartLockDeviceInfo> = {
    id: 'SN123456',
    name: 'Test Lock',
    description: 'Test Description',
    type: SmartLockType.WIFI_LOCK,
    company_code: 'SITE-ABC',
    longitude: 114.1234,
    latitude: 22.5678,
    loc_type: LocationType.GPS,
    lock_status: true,
  };

  beforeEach(async () => {
    const mockCompanyService = {
      findAndMapCompanyCodeWithCicSiteId: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SmartLockDeviceMapper,
        {
          provide: CompanyService,
          useValue: mockCompanyService,
        },
      ],
    }).compile();

    mapper = module.get<SmartLockDeviceMapper>(SmartLockDeviceMapper);
    companyService = module.get(CompanyService);
  });

  describe('CIC API Structure Compliance', () => {
    it('should output CIC-compliant structure for lock-key device', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-ABC': { siteId: 'SITE-ABC', cicSiteId: 1001 },
      });

      const result = await mapper.toCreate(baseDevice as SmartLockDeviceInfo);

      expect(result).toHaveLength(1);
      const device = result[0];

      // Key fields validation
      expect(device.category4S).toBe(CicDeviceCategory.LOCK_KEY);
      expect(device.category4S).toBe('lock-key');
      expect(typeof device.siteId).toBe('string');
      expect(device.siteId).toBe('SITE-ABC');
      expect(typeof device.cicSiteId).toBe('number');
      expect(device.cicSiteId).toBe(1001);
      expect(device.pushAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);

      // deviceProperties validation
      expect(device.deviceProperties).toBeDefined();
      expect(device.deviceProperties.deviceSn).toBe('LK.SN123456');
      expect(typeof device.deviceProperties.deviceName).toBe('string');
      expect(device.deviceProperties.deviceName).toBe('Test Lock');
      expect(typeof device.deviceProperties.lockType).toBe('number');
      expect(device.deviceProperties.lockType).toBeGreaterThanOrEqual(1);
      expect(device.deviceProperties.lockType).toBeLessThanOrEqual(5);
      expect(typeof device.deviceProperties.blnState).toBe('number');
      expect([
        DeviceStatus.BINDING,
        DeviceStatus.DISABLED,
        DeviceStatus.IDLE,
      ]).toContain(device.deviceProperties.blnState);
      expect(typeof device.deviceProperties.locationType).toBe('number');
      expect([LocationType.GPS, LocationType.FLOOR_PLAN]).toContain(
        device.deviceProperties.locationType,
      );

      // additionalProperties validation
      expect(device.additionalProperties).toBeDefined();
    });

    it('should set cicSiteId as positive integer when mapping provides it', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-ABC': { siteId: 'SITE-ABC', cicSiteId: 12345 },
      });

      const result = await mapper.toCreate(baseDevice as SmartLockDeviceInfo);

      expect(typeof result[0].cicSiteId).toBe('number');
      expect(result[0].cicSiteId).toBeGreaterThan(0);
      expect(Number.isInteger(result[0].cicSiteId)).toBe(true);
      expect(result[0].cicSiteId).toBe(12345);
    });

    it('should set cicSiteId as undefined when mapping is missing', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(baseDevice as SmartLockDeviceInfo);

      expect(result[0].cicSiteId).toBeUndefined();
      expect(result[0].cicSiteId).not.toBe(null);
      expect(result[0].cicSiteId).not.toBe(0);
    });

    it('should use company_code as siteId when no mapping provided', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, company_code: 'SITE-XYZ' };
      const result = await mapper.toCreate(device as SmartLockDeviceInfo);

      expect(result[0].siteId).toBe('SITE-XYZ');
    });

    it('should use mapping siteId when provided', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'INTERNAL-001': { siteId: 'CIC-SITE-999', cicSiteId: 555 },
      });

      const device = { ...baseDevice, company_code: 'INTERNAL-001' };
      const result = await mapper.toCreate(device as SmartLockDeviceInfo);

      expect(result[0].siteId).toBe('CIC-SITE-999');
      expect(result[0].siteId).not.toBe('INTERNAL-001');
    });
  });

  describe('lockType Variations', () => {
    const lockTypeCases = [
      {
        type: SmartLockType.WIFI_LOCK,
        expected: 1,
        description: 'WiFi Lock',
      },
      {
        type: SmartLockType.BLUETOOTH_LOCK,
        expected: 2,
        description: 'Bluetooth Lock',
      },
      {
        type: SmartLockType.FOUR_G_LOCK,
        expected: 3,
        description: '4G Lock',
      },
      {
        type: SmartLockType.LORA_LOCK,
        expected: 4,
        description: 'LoRa Lock',
      },
      {
        type: SmartLockType.OTHER_LOCK,
        expected: 5,
        description: 'Other Lock',
      },
    ];

    lockTypeCases.forEach(({ type, expected, description }) => {
      it(`should map ${type} to lockType ${expected} (${description})`, async () => {
        companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

        const device = { ...baseDevice, type };
        const result = await mapper.toCreate(device as SmartLockDeviceInfo);

        expect(result[0].deviceProperties.lockType).toBe(expected);
      });
    });

    it('should default to lockType 5 (Other Lock) for unknown type', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, type: 'unknown_type' };
      const result = await mapper.toCreate(
        device as unknown as SmartLockDeviceInfo,
      );

      expect(result[0].deviceProperties.lockType).toBe(5);
    });

    it('should default to lockType 5 (Other Lock) for null type', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, type: null };
      const result = await mapper.toCreate(
        device as unknown as SmartLockDeviceInfo,
      );

      expect(result[0].deviceProperties.lockType).toBe(5);
    });

    it('should default to lockType 5 (Other Lock) for undefined type', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, type: undefined };
      const result = await mapper.toCreate(
        device as unknown as SmartLockDeviceInfo,
      );

      expect(result[0].deviceProperties.lockType).toBe(5);
    });
  });

  describe('blnState Variations', () => {
    // Note: Current mapper logic only uses DISABLED (2) and IDLE (3)
    // BINDING (1) is defined in DeviceStatus enum but not currently used

    it('should map lock_status true to blnState IDLE (3)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, lock_status: true };
      const result = await mapper.toCreate(device as SmartLockDeviceInfo);

      expect(result[0].deviceProperties.blnState).toBe(DeviceStatus.IDLE);
      expect(result[0].deviceProperties.blnState).toBe(3);
    });

    it('should map lock_status false to blnState DISABLED (2)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, lock_status: false };
      const result = await mapper.toCreate(device as SmartLockDeviceInfo);

      expect(result[0].deviceProperties.blnState).toBe(DeviceStatus.DISABLED);
      expect(result[0].deviceProperties.blnState).toBe(2);
    });

    it('should map null lock_status to blnState DISABLED (2)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, lock_status: null };
      const result = await mapper.toCreate(
        device as unknown as SmartLockDeviceInfo,
      );

      expect(result[0].deviceProperties.blnState).toBe(DeviceStatus.DISABLED);
      expect(result[0].deviceProperties.blnState).toBe(2);
    });

    it('should map undefined lock_status to blnState DISABLED (2)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, lock_status: undefined };
      const result = await mapper.toCreate(
        device as unknown as SmartLockDeviceInfo,
      );

      expect(result[0].deviceProperties.blnState).toBe(DeviceStatus.DISABLED);
      expect(result[0].deviceProperties.blnState).toBe(2);
    });
  });

  describe('locationType Variations', () => {
    it('should use locationType GPS (1) when loc_type is 1', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, loc_type: LocationType.GPS };
      const result = await mapper.toCreate(device as SmartLockDeviceInfo);

      expect(result[0].deviceProperties.locationType).toBe(LocationType.GPS);
      expect(result[0].deviceProperties.locationType).toBe(1);
    });

    it('should use locationType FLOOR_PLAN (2) when loc_type is 2', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, loc_type: LocationType.FLOOR_PLAN };
      const result = await mapper.toCreate(device as SmartLockDeviceInfo);

      expect(result[0].deviceProperties.locationType).toBe(
        LocationType.FLOOR_PLAN,
      );
      expect(result[0].deviceProperties.locationType).toBe(2);
    });

    it('should default to locationType GPS (1) when loc_type is null', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, loc_type: null };
      const result = await mapper.toCreate(
        device as unknown as SmartLockDeviceInfo,
      );

      expect(result[0].deviceProperties.locationType).toBe(LocationType.GPS);
      expect(result[0].deviceProperties.locationType).toBe(1);
    });

    it('should default to locationType GPS (1) when loc_type is undefined', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, loc_type: undefined };
      const result = await mapper.toCreate(
        device as unknown as SmartLockDeviceInfo,
      );

      expect(result[0].deviceProperties.locationType).toBe(LocationType.GPS);
      expect(result[0].deviceProperties.locationType).toBe(1);
    });

    it('should default to locationType GPS (1) when loc_type is 0', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, loc_type: 0 };
      const result = await mapper.toCreate(
        device as unknown as SmartLockDeviceInfo,
      );

      expect(result[0].deviceProperties.locationType).toBe(LocationType.GPS);
      expect(result[0].deviceProperties.locationType).toBe(1);
    });
  });

  describe('locationType and additionalProperties compliance', () => {
    // CIC API Spec: If locationType=1 (GPS): longitude and latitude are required
    it('should include longitude and latitude in additionalProperties when locationType is GPS', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = {
        ...baseDevice,
        loc_type: LocationType.GPS,
        longitude: 114.1695,
        latitude: 22.3193,
      };
      const result = await mapper.toCreate(device as SmartLockDeviceInfo);

      expect(result[0].deviceProperties.locationType).toBe(LocationType.GPS);
      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.longitude).toBe('114.1695');
      expect(result[0].additionalProperties?.latitude).toBe('22.3193');
    });

    // CIC API Spec: If locationType=2 (Floor Plan): planX and planY are required
    // CURRENT IMPLEMENTATION GAP: Entity doesn't have planX, planY, locationUrl, or locationDesc fields
    it('should include longitude/latitude even for FLOOR_PLAN (NOT CIC compliant - implementation gap)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = {
        ...baseDevice,
        loc_type: LocationType.FLOOR_PLAN,
        longitude: 114.1695,
        latitude: 22.3193,
      };
      const result = await mapper.toCreate(device as SmartLockDeviceInfo);

      expect(result[0].deviceProperties.locationType).toBe(
        LocationType.FLOOR_PLAN,
      );
      expect(result[0].additionalProperties).toBeDefined();

      // Current behavior: Always includes longitude/latitude regardless of locationType
      expect(result[0].additionalProperties?.longitude).toBe('114.1695');
      expect(result[0].additionalProperties?.latitude).toBe('22.3193');

      // Expected per CIC spec but NOT implemented:
      // - additionalProperties should have planX, planY, locationUrl
      // - Entity needs: planX, planY, locationUrl, locationDesc fields
      expect(result[0].additionalProperties).not.toHaveProperty('planX');
      expect(result[0].additionalProperties).not.toHaveProperty('planY');
      expect(result[0].additionalProperties).not.toHaveProperty('locationUrl');
      expect(result[0].additionalProperties).not.toHaveProperty('locationDesc');
    });

    it('should always include longitude/latitude regardless of locationType (current behavior)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const gpsDevice = {
        ...baseDevice,
        loc_type: LocationType.GPS,
        longitude: 100,
        latitude: 50,
      };
      const floorPlanDevice = {
        ...baseDevice,
        id: 'DEVICE2',
        loc_type: LocationType.FLOOR_PLAN,
        longitude: 200,
        latitude: 75,
      };

      const gpsResult = await mapper.toCreate(gpsDevice as SmartLockDeviceInfo);
      const floorResult = await mapper.toCreate(
        floorPlanDevice as SmartLockDeviceInfo,
      );

      // Both include longitude/latitude (current implementation)
      expect(gpsResult[0].additionalProperties?.longitude).toBe('100');
      expect(gpsResult[0].additionalProperties?.latitude).toBe('50');
      expect(floorResult[0].additionalProperties?.longitude).toBe('200');
      expect(floorResult[0].additionalProperties?.latitude).toBe('75');
    });
  });

  describe('deviceName Field Variations', () => {
    it('should use device name when provided', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, name: 'Main Entrance Lock' };
      const result = await mapper.toCreate(device as SmartLockDeviceInfo);

      expect(result[0].deviceProperties.deviceName).toBe('Main Entrance Lock');
    });

    it('should fallback to deviceSn when name is null', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, name: null, id: 'SN123456' };
      const result = await mapper.toCreate(
        device as unknown as SmartLockDeviceInfo,
      );

      expect(result[0].deviceProperties.deviceName).toBe('LK.SN123456');
    });

    it('should fallback to deviceSn when name is undefined', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, name: undefined, id: 'SN123456' };
      const result = await mapper.toCreate(
        device as unknown as SmartLockDeviceInfo,
      );

      expect(result[0].deviceProperties.deviceName).toBe('LK.SN123456');
    });

    it('should NOT fallback to deviceSn when name is empty string (current behavior)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, name: '', id: 'SN123456' };
      const result = await mapper.toCreate(device as SmartLockDeviceInfo);

      // Current behavior: ?? operator only checks null/undefined, not empty string
      // Empty string is kept as-is (may want to change to || operator for falsy check)
      expect(result[0].deviceProperties.deviceName).toBe('');
    });

    it('should handle special characters in device name', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, name: 'Lock #1 (East) - Main' };
      const result = await mapper.toCreate(device as SmartLockDeviceInfo);

      expect(result[0].deviceProperties.deviceName).toBe(
        'Lock #1 (East) - Main',
      );
    });

    it('should handle very long device names', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const longName = 'A'.repeat(200);
      const device = { ...baseDevice, name: longName };
      const result = await mapper.toCreate(device as SmartLockDeviceInfo);

      expect(result[0].deviceProperties.deviceName).toBe(longName);
      expect(result[0].deviceProperties.deviceName?.length).toBe(200);
    });
  });

  describe('additionalProperties Variations', () => {
    it('should map description to remark in additionalProperties', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, description: 'South entrance lock' };
      const result = await mapper.toCreate(device as SmartLockDeviceInfo);

      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.remark).toBe(
        'South entrance lock',
      );
    });

    it('should handle null description', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, description: null };
      const result = await mapper.toCreate(
        device as unknown as SmartLockDeviceInfo,
      );

      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.remark).toBeNull();
      expect(result[0].additionalProperties?.remark).not.toBe('null');
    });

    it('should handle undefined description', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, description: undefined };
      const result = await mapper.toCreate(
        device as unknown as SmartLockDeviceInfo,
      );

      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.remark).toBeUndefined();
    });

    it('should convert longitude number to string', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, longitude: 114.1234 };
      const result = await mapper.toCreate(device as SmartLockDeviceInfo);

      expect(result[0].additionalProperties).toBeDefined();
      expect(typeof result[0].additionalProperties?.longitude).toBe('string');
      expect(result[0].additionalProperties?.longitude).toBe('114.1234');
    });

    it('should convert latitude number to string', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, latitude: 22.5678 };
      const result = await mapper.toCreate(device as SmartLockDeviceInfo);

      expect(result[0].additionalProperties).toBeDefined();
      expect(typeof result[0].additionalProperties?.latitude).toBe('string');
      expect(result[0].additionalProperties?.latitude).toBe('22.5678');
    });

    it('should default longitude to "0" when null', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, longitude: null };
      const result = await mapper.toCreate(
        device as unknown as SmartLockDeviceInfo,
      );

      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.longitude).toBe('0');
      expect(typeof result[0].additionalProperties?.longitude).toBe('string');
    });

    it('should default latitude to "0" when null', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, latitude: null };
      const result = await mapper.toCreate(
        device as unknown as SmartLockDeviceInfo,
      );

      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.latitude).toBe('0');
      expect(typeof result[0].additionalProperties?.latitude).toBe('string');
    });

    it('should default longitude to "0" when undefined', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, longitude: undefined };
      const result = await mapper.toCreate(
        device as unknown as SmartLockDeviceInfo,
      );

      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.longitude).toBe('0');
    });

    it('should default latitude to "0" when undefined', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, latitude: undefined };
      const result = await mapper.toCreate(
        device as unknown as SmartLockDeviceInfo,
      );

      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.latitude).toBe('0');
    });

    it('should handle zero longitude/latitude', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, longitude: 0, latitude: 0 };
      const result = await mapper.toCreate(device as SmartLockDeviceInfo);

      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.longitude).toBe('0');
      expect(result[0].additionalProperties?.latitude).toBe('0');
    });

    it('should handle negative longitude/latitude', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, longitude: -114.5, latitude: -22.3 };
      const result = await mapper.toCreate(device as SmartLockDeviceInfo);

      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.longitude).toBe('-114.5');
      expect(result[0].additionalProperties?.latitude).toBe('-22.3');
    });

    it('should handle very precise coordinates (many decimal places)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = {
        ...baseDevice,
        longitude: 114.123456789,
        latitude: 22.987654321,
      };
      const result = await mapper.toCreate(device as SmartLockDeviceInfo);

      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.longitude).toBe('114.123456789');
      expect(result[0].additionalProperties?.latitude).toBe('22.987654321');
    });
  });

  describe('deviceSn Encoding', () => {
    it('should encode deviceSn with LK prefix', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, id: 'abc123' };
      const result = await mapper.toCreate(device as SmartLockDeviceInfo);

      expect(result[0].deviceProperties.deviceSn).toBe('LK.abc123');
    });

    it('should handle deviceSn with special characters', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, id: 'SN-123_456' };
      const result = await mapper.toCreate(device as SmartLockDeviceInfo);

      expect(result[0].deviceProperties.deviceSn).toBe('LK.SN-123_456');
    });

    it('should handle very long device IDs', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const longId = 'X'.repeat(100);
      const device = { ...baseDevice, id: longId };
      const result = await mapper.toCreate(device as SmartLockDeviceInfo);

      expect(result[0].deviceProperties.deviceSn).toBe(`LK.${longId}`);
      expect(result[0].deviceProperties.deviceSn.length).toBe(103); // 'LK.' + 100 chars
    });
  });

  describe('pushAt Timestamp', () => {
    it('should generate pushAt in ISO 8601 format', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(baseDevice as SmartLockDeviceInfo);

      // Test ISO 8601 format
      expect(result[0].pushAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);

      // Test valid date
      const date = new Date(result[0].pushAt);
      expect(date).toBeInstanceOf(Date);
      expect(isNaN(date.getTime())).toBe(false);

      // Test timezone present (ends with Z or ±HH:MM)
      expect(result[0].pushAt).toMatch(/Z$|[+-]\d{2}:\d{2}$/);
    });

    it('should generate current timestamp for pushAt', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const beforeCall = new Date();
      const result = await mapper.toCreate(baseDevice as SmartLockDeviceInfo);
      const afterCall = new Date();

      const pushAtDate = new Date(result[0].pushAt);

      // Verify pushAt is within reasonable time range (within 1 second)
      expect(pushAtDate.getTime()).toBeGreaterThanOrEqual(
        beforeCall.getTime() - 1000,
      );
      expect(pushAtDate.getTime()).toBeLessThanOrEqual(
        afterCall.getTime() + 1000,
      );
    });
  });

  describe('Array vs Single Device Input', () => {
    it('should process single device via toCreate', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-ABC': { siteId: 'SITE-ABC', cicSiteId: 1001 },
      });

      const result = await mapper.toCreate(baseDevice as SmartLockDeviceInfo);

      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(1);
      expect(result[0].category4S).toBe(CicDeviceCategory.LOCK_KEY);
      expect(result[0].siteId).toBe('SITE-ABC');
      expect(result[0].deviceProperties.deviceSn).toBe('LK.SN123456');
    });

    it('should process array of devices via toCreate', async () => {
      const devices = [
        { ...baseDevice, id: 'DEV1', company_code: 'SITE-A' },
        { ...baseDevice, id: 'DEV2', company_code: 'SITE-B' },
        { ...baseDevice, id: 'DEV3', company_code: 'SITE-C' },
      ];

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-A': { siteId: 'SITE-A', cicSiteId: 100 },
        'SITE-B': { siteId: 'SITE-B', cicSiteId: 200 },
        'SITE-C': { siteId: 'SITE-C', cicSiteId: 300 },
      });

      const result = await mapper.toCreate(devices as SmartLockDeviceInfo[]);

      expect(result).toHaveLength(3);
      expect(result[0].deviceProperties.deviceSn).toBe('LK.DEV1');
      expect(result[0].siteId).toBe('SITE-A');
      expect(result[0].cicSiteId).toBe(100);
      expect(result[1].deviceProperties.deviceSn).toBe('LK.DEV2');
      expect(result[1].siteId).toBe('SITE-B');
      expect(result[1].cicSiteId).toBe(200);
      expect(result[2].deviceProperties.deviceSn).toBe('LK.DEV3');
      expect(result[2].siteId).toBe('SITE-C');
      expect(result[2].cicSiteId).toBe(300);
    });

    it('should call CompanyService once with all unique company_codes', async () => {
      const devices = [
        { ...baseDevice, id: 'DEV1', company_code: 'SITE-A' },
        { ...baseDevice, id: 'DEV2', company_code: 'SITE-B' },
        { ...baseDevice, id: 'DEV3', company_code: 'SITE-A' }, // duplicate
        { ...baseDevice, id: 'DEV4', company_code: 'SITE-C' },
        { ...baseDevice, id: 'DEV5', company_code: 'SITE-B' }, // duplicate
      ];

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      await mapper.toCreate(devices as SmartLockDeviceInfo[]);

      expect(
        companyService.findAndMapCompanyCodeWithCicSiteId,
      ).toHaveBeenCalledTimes(1);
      const calledWith =
        companyService.findAndMapCompanyCodeWithCicSiteId.mock.calls[0][0];
      expect(calledWith).toHaveLength(5); // All 5 company codes passed (no deduplication in mapper)
    });
  });

  describe('toUpdate and toDelete Methods', () => {
    it('should return same structure for toUpdate as toCreate', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-ABC': { siteId: 'SITE-ABC', cicSiteId: 1001 },
      });

      const createResult = await mapper.toCreate(
        baseDevice as SmartLockDeviceInfo,
      );
      const updateResult = await mapper.toUpdate(
        baseDevice as SmartLockDeviceInfo,
      );

      expect(createResult).toHaveLength(1);
      expect(updateResult).toHaveLength(1);

      // Both should have same CIC fields
      expect(updateResult[0].category4S).toBe(createResult[0].category4S);
      expect(updateResult[0].siteId).toBe(createResult[0].siteId);
      expect(updateResult[0].cicSiteId).toBe(createResult[0].cicSiteId);
      expect(updateResult[0].deviceProperties.deviceSn).toBe(
        createResult[0].deviceProperties.deviceSn,
      );
      expect(updateResult[0].deviceProperties.deviceName).toBe(
        createResult[0].deviceProperties.deviceName,
      );
      expect(updateResult[0].deviceProperties.lockType).toBe(
        createResult[0].deviceProperties.lockType,
      );
      expect(updateResult[0].deviceProperties.blnState).toBe(
        createResult[0].deviceProperties.blnState,
      );
    });

    it('should return minimal structure for toDelete with deviceSn, siteId, cicSiteId', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-XYZ': { siteId: 'SITE-XYZ', cicSiteId: 555 },
      });

      const device = { ...baseDevice, company_code: 'SITE-XYZ', id: 'lock123' };
      const result = await mapper.toDelete(device as SmartLockDeviceInfo);

      expect(result).toHaveLength(1);
      expect(result[0].category4S).toBe(CicDeviceCategory.LOCK_KEY);
      expect(result[0].siteId).toBe('SITE-XYZ');
      expect(result[0].cicSiteId).toBe(555);
      expect(result[0].deviceSn).toBe('LK.lock123');

      // Should not have deviceProperties or additionalProperties
      expect(result[0]).not.toHaveProperty('deviceProperties');
      expect(result[0]).not.toHaveProperty('additionalProperties');
      expect(result[0]).not.toHaveProperty('pushAt');
    });

    it('should handle missing cicSiteId in toDelete', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toDelete(baseDevice as SmartLockDeviceInfo);

      expect(result[0].cicSiteId).toBeUndefined();
      expect(result[0].siteId).toBe('SITE-ABC');
    });
  });

  describe('Edge Cases & Error Scenarios', () => {
    it('should handle device with all optional fields null (required fields present)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = {
        id: 'MIN001',
        company_code: 'SITE-MIN', // Required field - must be present
        name: null,
        description: null,
        type: null,
        longitude: null,
        latitude: null,
        loc_type: null,
        lock_status: null,
      };

      const result = await mapper.toCreate(
        device as unknown as SmartLockDeviceInfo,
      );

      expect(result).toHaveLength(1);
      expect(result[0].category4S).toBe(CicDeviceCategory.LOCK_KEY);
      expect(result[0].siteId).toBe('SITE-MIN'); // company_code must be present
      expect(result[0].deviceProperties.lockType).toBe(5); // Default OTHER_LOCK
      expect(result[0].deviceProperties.blnState).toBe(DeviceStatus.DISABLED); // Falsy -> DISABLED
      expect(result[0].deviceProperties.locationType).toBe(LocationType.GPS); // Default GPS
      expect(result[0].deviceProperties.deviceName).toBe('LK.MIN001'); // Fallback to deviceSn
      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.longitude).toBe('0');
      expect(result[0].additionalProperties?.latitude).toBe('0');
    });

    it('should handle device with all optional fields undefined (required fields present)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = {
        id: 'MIN002',
        company_code: 'SITE-MIN2', // Required field - must be present
        name: undefined,
        description: undefined,
        type: undefined,
        longitude: undefined,
        latitude: undefined,
        loc_type: undefined,
        lock_status: undefined,
      };

      const result = await mapper.toCreate(
        device as unknown as SmartLockDeviceInfo,
      );

      expect(result).toHaveLength(1);
      expect(result[0].siteId).toBe('SITE-MIN2'); // company_code must be present
      expect(result[0].deviceProperties.lockType).toBe(5);
      expect(result[0].deviceProperties.blnState).toBe(DeviceStatus.DISABLED);
      expect(result[0].deviceProperties.locationType).toBe(LocationType.GPS);
      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.longitude).toBe('0');
      expect(result[0].additionalProperties?.latitude).toBe('0');
    });

    it('should handle device with minimal required fields only (id and company_code)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = {
        id: 'MIN003',
        company_code: 'SITE-MIN3', // Required field - must be present
      };

      const result = await mapper.toCreate(
        device as unknown as SmartLockDeviceInfo,
      );

      expect(result).toHaveLength(1);
      expect(result[0].category4S).toBe(CicDeviceCategory.LOCK_KEY);
      expect(result[0].siteId).toBe('SITE-MIN3');
      expect(result[0].deviceProperties.deviceSn).toBe('LK.MIN003');
      expect(result[0].pushAt).toBeDefined();
      expect(result[0].deviceProperties).toBeDefined();
      expect(result[0].additionalProperties).toBeDefined();
    });

    it('should handle CompanyService throwing error', async () => {
      const error = new Error('Database connection failed');
      companyService.findAndMapCompanyCodeWithCicSiteId.mockRejectedValue(
        error,
      );

      // Error should propagate to caller
      await expect(
        mapper.toCreate(baseDevice as SmartLockDeviceInfo),
      ).rejects.toThrow('Database connection failed');
    });

    it('should handle very large cicSiteId numbers', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-ABC': { siteId: 'SITE-ABC', cicSiteId: Number.MAX_SAFE_INTEGER },
      });

      const result = await mapper.toCreate(baseDevice as SmartLockDeviceInfo);

      expect(result[0].cicSiteId).toBe(Number.MAX_SAFE_INTEGER);
      expect(Number.isInteger(result[0].cicSiteId)).toBe(true);
      expect(result[0].cicSiteId).toBeGreaterThan(0);
    });

    it('should preserve original data immutability', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const originalDevice = {
        id: 'IMMUTABLE',
        name: 'Original Name',
        company_code: 'SITE-ORIG',
        type: SmartLockType.WIFI_LOCK,
        longitude: 100,
        latitude: 50,
        lock_status: true,
        loc_type: LocationType.GPS,
      };

      // Clone to verify no mutation
      const deviceClone = { ...originalDevice };

      await mapper.toCreate(originalDevice as SmartLockDeviceInfo);

      // Verify original device not mutated
      expect(originalDevice).toEqual(deviceClone);
      expect(originalDevice.id).toBe('IMMUTABLE');
      expect(originalDevice.name).toBe('Original Name');
      expect(originalDevice.longitude).toBe(100);
      expect(originalDevice.latitude).toBe(50);
    });
  });
});
