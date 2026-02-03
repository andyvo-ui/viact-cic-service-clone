import { Test, TestingModule } from '@nestjs/testing';
import { GasSensorDeviceMapper } from '../mappers/gas-sensor-device.mapper';
import { CompanyService } from '../../company/services/company.service';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { GasDeviceWithMapping } from '../entities/gas-device.interface';
import { LocationType } from '../constants/location-type.constant';

describe('GasSensorDeviceMapper', () => {
  let mapper: GasSensorDeviceMapper;
  let companyService: jest.Mocked<CompanyService>;

  // Valid GPS positioning device (parent_type !== 'floor')
  const gpsDevice: GasDeviceWithMapping = {
    device_id: 'GAS-001',
    company_code: 'SITE-001',
    alias: 'Underground Storage Room A',
    name: 'Gas Sensor 001',
    created_at: '2025-01-06T10:00:00+08:00',
    updated_at: '2025-01-06T14:40:16+08:00',
    parent_type: 'site', // Not 'floor' → GPS positioning
    longitude: 114.366421,
    latitude: 22.711811,
  };

  // Valid Floor Plan positioning device (parent_type = 'floor')
  const floorPlanDevice: GasDeviceWithMapping = {
    device_id: 'GAS-002',
    company_code: 'SITE-001',
    alias: 'Room B - Level 2',
    name: 'Gas Sensor 002',
    created_at: '2025-01-06T10:00:00+08:00',
    updated_at: '2025-01-06T14:40:16+08:00',
    parent_type: 'floor', // 'floor' → Floor plan positioning
    longitude: 123.456, // Should map to planX
    latitude: 456.789, // Should map to planY
  };

  beforeEach(async () => {
    const mockCompanyService = {
      findAndMapCompanyCodeWithCicSiteId: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GasSensorDeviceMapper,
        {
          provide: CompanyService,
          useValue: mockCompanyService,
        },
      ],
    }).compile();

    mapper = module.get<GasSensorDeviceMapper>(GasSensorDeviceMapper);
    companyService = module.get(CompanyService);
  });

  describe('CIC API Structure Compliance (confined-space)', () => {
    it('should output CIC-compliant structure for confined-space category', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'SITE-001', cicSiteId: 1001 },
      });

      const result = await mapper.toCreate(gpsDevice);

      expect(result).toHaveLength(1);
      const device = result[0];

      // Spec page 4483-4502: Key fields validation
      expect(device.category4S).toBe(CicDeviceCategory.CONFINED_SPACE);
      expect(device.category4S).toBe('confined-space');
      expect(typeof device.siteId).toBe('string');
      expect(device.siteId).toBe('SITE-001');
      expect(typeof device.cicSiteId).toBe('number');
      expect(device.cicSiteId).toBe(1001);

      // pushAt should be valid ISO 8601 format with timezone
      expect(device.pushAt).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/,
      );

      // deviceProperties validation
      expect(device.deviceProperties).toBeDefined();
      expect(typeof device.deviceProperties.deviceSn).toBe('string');
      expect(device.deviceProperties.deviceSn).toContain('CS.');
      expect(typeof device.deviceProperties.deviceName).toBe('string');
      expect(device.deviceProperties.deviceName).toBe('Gas Sensor 001');
    });

    it('should verify category4S is exactly "confined-space"', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(gpsDevice);

      expect(result[0].category4S).toBe('confined-space');
      expect(result[0].category4S).not.toBe('CONFINED_SPACE');
      expect(result[0].category4S).not.toBe('confinedSpace');
      expect(result[0].category4S).not.toBe('gas-sensor');
    });

    it('should ensure siteId is string type, not number', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'SITE-001', cicSiteId: 1001 },
      });

      const result = await mapper.toCreate(gpsDevice);

      expect(typeof result[0].siteId).toBe('string');
      expect(typeof result[0].siteId).not.toBe('number');
    });

    it('should set cicSiteId as positive integer when mapping provides it', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'SITE-001', cicSiteId: 1001 },
      });

      const result = await mapper.toCreate(gpsDevice);

      expect(typeof result[0].cicSiteId).toBe('number');
      expect(result[0].cicSiteId).toBeGreaterThan(0);
      expect(result[0].cicSiteId).toBe(1001);
    });

    it('should set cicSiteId as undefined when mapping does not provide it', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'SITE-001' }, // No cicSiteId
      });

      const result = await mapper.toCreate(gpsDevice);

      expect(result[0].cicSiteId).toBeUndefined();
      expect(result[0].cicSiteId).not.toBe(null);
      expect(result[0].cicSiteId).not.toBe(0);
    });

    it('should encode deviceSn with CS. prefix for confined-space category', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(gpsDevice);

      expect(result[0].deviceProperties.deviceSn).toContain('CS.');
      expect(result[0].deviceProperties.deviceSn).toContain('GAS-001');
      expect(result[0].deviceProperties.deviceSn).toBe('CS.GAS-001');
    });

    it('should format pushAt in ISO 8601 with timezone', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(gpsDevice);

      // Spec requires format: YYYY-MM-DDTHH:MM:SS±HH:MM
      expect(result[0].pushAt).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/,
      );
    });
  });

  describe('SPEC VIOLATION: Missing spaceName Field', () => {
    it('DOCUMENTS that deviceProperties.spaceName is MISSING (REQUIRED by spec page 4510-4511)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(gpsDevice);

      // Spec page 4510-4511: spaceName is REQUIRED
      // Expected: deviceProperties.spaceName should exist
      // Actual: field is missing from current implementation
      expect(result[0].deviceProperties).not.toHaveProperty('spaceName');

      // VIOLATION: This should be:
      // expect(result[0].deviceProperties.spaceName).toBe('Underground Storage Room A');
      // or fallback to device name if alias is null
    });

    it('DOCUMENTS that spaceName should use alias when available', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const deviceWithAlias: GasDeviceWithMapping = {
        ...gpsDevice,
        alias: 'Main Storage Area',
        name: 'Gas Sensor 001',
      };

      const result = await mapper.toCreate(deviceWithAlias);

      // VIOLATION: spaceName field should exist and use alias
      // Expected: result[0].deviceProperties.spaceName = 'Main Storage Area'
      expect(result[0].deviceProperties).not.toHaveProperty('spaceName');
    });

    it('DOCUMENTS that spaceName should fallback to name when alias is null', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const deviceNoAlias: GasDeviceWithMapping = {
        ...gpsDevice,
        alias: null,
        name: 'Gas Sensor 003',
      };

      const result = await mapper.toCreate(deviceNoAlias);

      // VIOLATION: spaceName should fallback to name when alias is null
      // Expected: result[0].deviceProperties.spaceName = 'Gas Sensor 003'
      expect(result[0].deviceProperties).not.toHaveProperty('spaceName');
    });
  });

  describe('Location Type Logic (GPS vs Floor Plan)', () => {
    it('should set locationType to 1 (GPS) when parent_type is not "floor"', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(gpsDevice);

      // Spec page 4514-4523: locationType=1 for GPS positioning
      expect(result[0].deviceProperties.locationType).toBe(
        LocationType.GPS_POSITIONING,
      );
      expect(result[0].deviceProperties.locationType).toBe(1);
    });

    it('should set locationType to 2 (Floor plan) when parent_type is "floor"', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(floorPlanDevice);

      // Spec page 4514-4523: locationType=2 for Floor plan positioning
      expect(result[0].deviceProperties.locationType).toBe(
        LocationType.FLOOR_PLAN_POSITIONING,
      );
      expect(result[0].deviceProperties.locationType).toBe(2);
    });

    it('should default to GPS positioning (locationType=1) when parent_type is null', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const deviceNullParent: GasDeviceWithMapping = {
        ...gpsDevice,
        parent_type: null,
      };

      const result = await mapper.toCreate(deviceNullParent);

      expect(result[0].deviceProperties.locationType).toBe(
        LocationType.GPS_POSITIONING,
      );
      expect(result[0].deviceProperties.locationType).toBe(1);
    });

    it('should default to GPS positioning (locationType=1) when parent_type is undefined', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const deviceUndefinedParent: GasDeviceWithMapping = {
        ...gpsDevice,
        parent_type: undefined,
      };

      const result = await mapper.toCreate(deviceUndefinedParent);

      expect(result[0].deviceProperties.locationType).toBe(
        LocationType.GPS_POSITIONING,
      );
    });

    it('should use GPS positioning for unknown parent_type values', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const deviceUnknownParent: GasDeviceWithMapping = {
        ...gpsDevice,
        parent_type: 'unknown',
      };

      const result = await mapper.toCreate(deviceUnknownParent);

      expect(result[0].deviceProperties.locationType).toBe(
        LocationType.GPS_POSITIONING,
      );
    });
  });

  describe('GPS Positioning (locationType=1)', () => {
    it('should include longitude and latitude in additionalProperties for GPS mode', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(gpsDevice);

      // Spec page 4514-4523: GPS requires longitude/latitude
      expect(result[0].deviceProperties.locationType).toBe(1);
      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.longitude).toBeDefined();
      expect(result[0].additionalProperties?.latitude).toBeDefined();
      expect(result[0].additionalProperties?.longitude).toBe('114.366421');
      expect(result[0].additionalProperties?.latitude).toBe('22.711811');
    });

    it('should convert longitude and latitude to string format for GPS', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(gpsDevice);

      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.longitude).not.toBe(114.366421);
      expect(result[0].additionalProperties?.latitude).not.toBe(22.711811);
    });

    it('should not include planX and planY for GPS positioning', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(gpsDevice);

      expect(result[0].deviceProperties.locationType).toBe(1);
      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.planX).toBeUndefined();
      expect(result[0].additionalProperties?.planY).toBeUndefined();
    });

    it('should handle null coordinates in GPS mode', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const deviceNullCoords: GasDeviceWithMapping = {
        ...gpsDevice,
        longitude: null,
        latitude: null,
      };

      const result = await mapper.toCreate(deviceNullCoords);

      expect(result[0].deviceProperties.locationType).toBe(1);
      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.longitude).toBeUndefined();
      expect(result[0].additionalProperties?.latitude).toBeUndefined();
    });

    it('should handle zero coordinates in GPS mode (different from smart-watch)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const deviceZeroCoords: GasDeviceWithMapping = {
        ...gpsDevice,
        longitude: 0,
        latitude: 0,
      };

      const result = await mapper.toCreate(deviceZeroCoords);

      // Gas sensors: zero coordinates are still included (unlike smart-watch which skips them)
      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.longitude).toBe('0');
      expect(result[0].additionalProperties?.latitude).toBe('0');
    });
  });

  describe('Floor Plan Positioning (locationType=2)', () => {
    it('should include planX and planY in additionalProperties for Floor plan mode', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(floorPlanDevice);

      // Spec page 4514-4523: Floor plan requires planX/planY
      expect(result[0].deviceProperties.locationType).toBe(2);
      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.planX).toBe('123.456');
      expect(result[0].additionalProperties?.planY).toBe('456.789');
    });

    it('should convert planX and planY to string format for Floor plan', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(floorPlanDevice);

      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.planX).not.toBe(123.456);
      expect(result[0].additionalProperties?.planY).not.toBe(456.789);
    });

    it('should not include longitude and latitude for Floor plan positioning', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(floorPlanDevice);

      expect(result[0].deviceProperties.locationType).toBe(2);
      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.longitude).toBeUndefined();
      expect(result[0].additionalProperties?.latitude).toBeUndefined();
    });

    it('should handle null coordinates in Floor plan mode', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const deviceNullCoords: GasDeviceWithMapping = {
        ...floorPlanDevice,
        parent_type: 'floor',
        longitude: null,
        latitude: null,
      };

      const result = await mapper.toCreate(deviceNullCoords);

      expect(result[0].deviceProperties.locationType).toBe(2);
      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.planX).toBeUndefined();
      expect(result[0].additionalProperties?.planY).toBeUndefined();
    });
  });

  describe('SPEC VIOLATION: Missing Optional Additional Properties', () => {
    it('DOCUMENTS that locationUrl is MISSING (optional per spec page 4526-4530)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(gpsDevice);

      // Spec page 4526-4530: locationUrl is optional (URL format)
      expect(result[0].additionalProperties).not.toHaveProperty('locationUrl');

      // VIOLATION: This field should be supported if provided
      // Expected: ability to pass and output locationUrl
    });

    it('DOCUMENTS that locationDesc is MISSING (optional per spec page 4531-4534)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(gpsDevice);

      // Spec page 4531-4534: locationDesc is optional
      expect(result[0].additionalProperties).not.toHaveProperty('locationDesc');

      // VIOLATION: This field should be supported if provided
    });

    it('DOCUMENTS that remark is MISSING (optional per spec page 4547-4550)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(gpsDevice);

      // Spec page 4547-4550: remark is optional
      expect(result[0].additionalProperties).not.toHaveProperty('remark');

      // VIOLATION: This field should be supported if provided
    });
  });

  describe('Device Properties', () => {
    it('should use device name when available', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(gpsDevice);

      expect(result[0].deviceProperties.deviceName).toBe('Gas Sensor 001');
    });

    it('should trim device name whitespace', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const deviceWithSpaces: GasDeviceWithMapping = {
        ...gpsDevice,
        name: '  Gas Sensor 001  ',
      };

      const result = await mapper.toCreate(deviceWithSpaces);

      expect(result[0].deviceProperties.deviceName).toBe('Gas Sensor 001');
      expect(result[0].deviceProperties.deviceName).not.toContain('  ');
    });

    it('should fallback to device_id when name is empty', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const deviceNoName: GasDeviceWithMapping = {
        ...gpsDevice,
        name: '',
      };

      const result = await mapper.toCreate(deviceNoName);

      expect(result[0].deviceProperties.deviceName).toBe('GAS-001');
    });

    it('should fallback to device_id when name is null', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const deviceNullName: GasDeviceWithMapping = {
        ...gpsDevice,
        name: null as any,
      };

      const result = await mapper.toCreate(deviceNullName);

      expect(result[0].deviceProperties.deviceName).toBe('GAS-001');
    });
  });

  describe('Company Mapping Scenarios', () => {
    it('should use mapped siteId when company mapping exists', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'MAPPED-SITE-001', cicSiteId: 1001 },
      });

      const result = await mapper.toCreate(gpsDevice);

      expect(result[0].siteId).toBe('MAPPED-SITE-001');
      expect(result[0].siteId).not.toBe('SITE-001');
      expect(result[0].cicSiteId).toBe(1001);
    });

    it('should fallback to company_code as siteId when mapping does not exist', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(gpsDevice);

      expect(result[0].siteId).toBe('SITE-001');
      expect(result[0].cicSiteId).toBeUndefined();
    });

    it('should handle multiple devices with different company codes', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'MAPPED-001', cicSiteId: 1001 },
        'SITE-002': { siteId: 'MAPPED-002', cicSiteId: 1002 },
      });

      const device2: GasDeviceWithMapping = {
        ...gpsDevice,
        device_id: 'GAS-002',
        company_code: 'SITE-002',
      };

      const result = await mapper.toCreate([gpsDevice, device2]);

      expect(result).toHaveLength(2);
      expect(result[0].siteId).toBe('MAPPED-001');
      expect(result[0].cicSiteId).toBe(1001);
      expect(result[1].siteId).toBe('MAPPED-002');
      expect(result[1].cicSiteId).toBe(1002);
    });

    it('should handle mixed scenarios: some with cicSiteId, some without', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'MAPPED-001', cicSiteId: 1001 },
        'SITE-002': { siteId: 'MAPPED-002' }, // No cicSiteId
      });

      const device2: GasDeviceWithMapping = {
        ...gpsDevice,
        device_id: 'GAS-002',
        company_code: 'SITE-002',
      };

      const result = await mapper.toCreate([gpsDevice, device2]);

      expect(result[0].cicSiteId).toBe(1001);
      expect(result[1].cicSiteId).toBeUndefined();
      expect(result[1].cicSiteId).not.toBe(null);
    });
  });

  describe('Input Format Variations', () => {
    it('should handle single GasDeviceWithMapping object', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(gpsDevice);

      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(1);
    });

    it('should handle array of GasDeviceWithMapping objects', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device2: GasDeviceWithMapping = {
        ...gpsDevice,
        device_id: 'GAS-002',
      };

      const result = await mapper.toCreate([gpsDevice, device2]);

      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(2);
    });

    it('should return empty array for empty input array', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate([]);

      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(0);
    });
  });

  describe('toUpdate Method', () => {
    it('should return McpDeviceUpdate with same structure as toCreate', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'SITE-001', cicSiteId: 1001 },
      });

      const result = await mapper.toUpdate(gpsDevice);

      expect(result).toHaveLength(1);
      expect(result[0].category4S).toBe('confined-space');
      expect(result[0].siteId).toBe('SITE-001');
      expect(result[0].cicSiteId).toBe(1001);
      expect(result[0].deviceProperties).toBeDefined();
      expect(result[0].additionalProperties).toBeDefined();
    });

    it('should handle array input for toUpdate', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device2: GasDeviceWithMapping = {
        ...gpsDevice,
        device_id: 'GAS-002',
      };

      const result = await mapper.toUpdate([gpsDevice, device2]);

      expect(result).toHaveLength(2);
    });
  });

  describe('toDelete Method', () => {
    it('should return minimal structure with only category4S, siteId, cicSiteId, deviceSn', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'SITE-001', cicSiteId: 1001 },
      });

      const result = await mapper.toDelete(gpsDevice);

      expect(result).toHaveLength(1);
      expect(result[0].category4S).toBe('confined-space');
      expect(result[0].siteId).toBe('SITE-001');
      expect(result[0].cicSiteId).toBe(1001);
      expect(result[0].deviceSn).toBe('CS.GAS-001');

      // Should NOT include deviceProperties or additionalProperties
      expect(result[0]).not.toHaveProperty('deviceProperties');
      expect(result[0]).not.toHaveProperty('additionalProperties');
      expect(result[0]).not.toHaveProperty('pushAt');
    });

    it('should handle array input for toDelete', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device2: GasDeviceWithMapping = {
        ...gpsDevice,
        device_id: 'GAS-002',
      };

      const result = await mapper.toDelete([gpsDevice, device2]);

      expect(result).toHaveLength(2);
      expect(result[0].deviceSn).toBe('CS.GAS-001');
      expect(result[1].deviceSn).toBe('CS.GAS-002');
    });
  });

  describe('Edge Cases', () => {
    it('should handle device with special characters in device_id', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const deviceSpecialChars: GasDeviceWithMapping = {
        ...gpsDevice,
        device_id: 'GAS-001_TEST#123',
      };

      const result = await mapper.toCreate(deviceSpecialChars);

      expect(result[0].deviceProperties.deviceSn).toContain('CS.');
      expect(result[0].deviceProperties.deviceSn).toContain('GAS-001_TEST#123');
    });

    it('should handle device with empty alias', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const deviceEmptyAlias: GasDeviceWithMapping = {
        ...gpsDevice,
        alias: '',
      };

      const result = await mapper.toCreate(deviceEmptyAlias);

      // Should still process without errors
      expect(result[0].deviceProperties.deviceName).toBe('Gas Sensor 001');
    });

    it('should handle device with undefined coordinates', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const deviceUndefinedCoords: GasDeviceWithMapping = {
        ...gpsDevice,
        longitude: undefined,
        latitude: undefined,
      };

      const result = await mapper.toCreate(deviceUndefinedCoords);

      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.longitude).toBeUndefined();
      expect(result[0].additionalProperties?.latitude).toBeUndefined();
    });

    it('should handle Floor plan device with only one coordinate', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const devicePartialCoords: GasDeviceWithMapping = {
        ...floorPlanDevice,
        longitude: 123.456,
        latitude: null,
      };

      const result = await mapper.toCreate(devicePartialCoords);

      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.planX).toBe('123.456');
      expect(result[0].additionalProperties?.planY).toBeUndefined();
    });
  });
});
