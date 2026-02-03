import { Test, TestingModule } from '@nestjs/testing';
import { SmartWatchDeviceMapper } from '../mappers/smart-watch-device.mapper';
import { CompanyService } from '../../company/services/company.service';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { SmartWatch } from '../entities/smart_watch.entity';

describe('SmartWatchDeviceMapper', () => {
  let mapper: SmartWatchDeviceMapper;
  let companyService: jest.Mocked<CompanyService>;

  const baseDevice: Partial<SmartWatch> = {
    id: 'uuid-123-456',
    company_code: 'SITE-001',
    timestamp: new Date('2025-01-06T14:40:16+08:00'),
    name: 'Smart Watch 001',
    description: 'Test smart watch',
    worker: {
      id: 'W1001',
      name: 'John Doe',
      phone: '+852 12345678',
    },
  };

  beforeEach(async () => {
    const mockCompanyService = {
      findAndMapCompanyCodeWithCicSiteId: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SmartWatchDeviceMapper,
        {
          provide: CompanyService,
          useValue: mockCompanyService,
        },
      ],
    }).compile();

    mapper = module.get<SmartWatchDeviceMapper>(SmartWatchDeviceMapper);
    companyService = module.get(CompanyService);
  });

  describe('CIC API Structure Compliance', () => {
    it('should output CIC-compliant structure for smart-monitoring-device', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'SITE-001', cicSiteId: 1001 },
      });

      const result = await mapper.toCreate(baseDevice as SmartWatch);

      expect(result).toHaveLength(1);
      const device = result[0];

      // Key fields validation per CIC spec page 4192-4221
      expect(device.category4S).toBe(CicDeviceCategory.SMART_MONITORING_DEVICE);
      expect(device.category4S).toBe('smart-monitoring-device');
      expect(typeof device.siteId).toBe('string');
      expect(device.siteId).toBe('SITE-001');
      expect(typeof device.cicSiteId).toBe('number');
      expect(device.cicSiteId).toBe(1001);

      // pushAt should be valid ISO 8601 format with timezone
      expect(device.pushAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);

      // deviceProperties validation
      expect(device.deviceProperties).toBeDefined();
      expect(typeof device.deviceProperties.deviceSn).toBe('string');
      expect(device.deviceProperties.deviceSn).toContain('SM.');
      expect(typeof device.deviceProperties.deviceName).toBe('string');
      expect(device.deviceProperties.deviceName).toBe('Smart Watch 001');

      // Worker validation (spec page 4217-4221: REQUIRED fields)
      expect(device.worker).toBeDefined();
      expect(typeof device.worker.workerId).toBe('string');
      expect(typeof device.worker.workerName).toBe('string');
      expect(typeof device.worker.phone).toBe('string');
    });

    it('should verify category4S is exactly "smart-monitoring-device"', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(baseDevice as SmartWatch);

      expect(result[0].category4S).toBe('smart-monitoring-device');
      expect(result[0].category4S).not.toBe('SMART_MONITORING_DEVICE');
      expect(result[0].category4S).not.toBe('smartMonitoringDevice');
    });

    it('should ensure siteId is string type, not number', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'SITE-001', cicSiteId: 1001 },
      });

      const result = await mapper.toCreate(baseDevice as SmartWatch);

      expect(typeof result[0].siteId).toBe('string');
      expect(typeof result[0].siteId).not.toBe('number');
    });

    it('should set cicSiteId as positive integer when mapping provides it', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'SITE-001', cicSiteId: 12345 },
      });

      const result = await mapper.toCreate(baseDevice as SmartWatch);

      expect(typeof result[0].cicSiteId).toBe('number');
      expect(result[0].cicSiteId).toBeGreaterThan(0);
      expect(Number.isInteger(result[0].cicSiteId)).toBe(true);
      expect(result[0].cicSiteId).toBe(12345);
    });

    it('should set cicSiteId as undefined when mapping is missing (not null, not 0)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(baseDevice as SmartWatch);

      expect(result[0].cicSiteId).toBeUndefined();
      expect(result[0].cicSiteId).not.toBe(null);
      expect(result[0].cicSiteId).not.toBe(0);
    });

    it('should verify pushAt is valid ISO 8601 format with timezone', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(baseDevice as SmartWatch);

      // ISO 8601 format: YYYY-MM-DDTHH:mm:ss±HH:mm
      expect(result[0].pushAt).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?([+-]\d{2}:\d{2}|Z)$/,
      );
    });

    it('should verify deviceSn encoding with prefix', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, id: 'test-device-123' };
      const result = await mapper.toCreate(device as unknown as SmartWatch);

      expect(result[0].deviceProperties.deviceSn).toContain('SM.');
      expect(result[0].deviceProperties.deviceSn).toBe('SM.test-device-123');
    });
  });

  describe('Company Mapping Scenarios', () => {
    it('should use mapped siteId and cicSiteId when cicSiteId is present', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'CIC-SITE-999', cicSiteId: 555 },
      });

      const result = await mapper.toCreate(baseDevice as SmartWatch);

      expect(result[0].siteId).toBe('CIC-SITE-999');
      expect(result[0].cicSiteId).toBe(555);
    });

    it('should use company_code as siteId when no mapping provided', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, company_code: 'SITE-XYZ' };
      const result = await mapper.toCreate(device as unknown as SmartWatch);

      expect(result[0].siteId).toBe('SITE-XYZ');
      expect(result[0].cicSiteId).toBeUndefined();
    });

    it('should handle multiple devices with different company codes', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'MAPPED-001', cicSiteId: 1001 },
        'SITE-002': { siteId: 'MAPPED-002', cicSiteId: 1002 },
      });

      const devices = [
        { ...baseDevice, id: 'device-1', company_code: 'SITE-001' },
        { ...baseDevice, id: 'device-2', company_code: 'SITE-002' },
      ];

      const result = await mapper.toCreate(devices as SmartWatch[]);

      expect(result).toHaveLength(2);
      expect(result[0].siteId).toBe('MAPPED-001');
      expect(result[0].cicSiteId).toBe(1001);
      expect(result[1].siteId).toBe('MAPPED-002');
      expect(result[1].cicSiteId).toBe(1002);
    });

    it('should handle empty company mapping gracefully', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(baseDevice as SmartWatch);

      expect(result[0].siteId).toBe('SITE-001');
      expect(result[0].cicSiteId).toBeUndefined();
    });
  });

  describe('Worker Information - Spec Compliance (REQUIRED FIELDS)', () => {
    /**
     * SPEC VIOLATION: Current code uses ?? 'N/A' fallback for required worker fields
     * Per CIC spec page 4217-4221: worker.id, worker.workerName, worker.phone are REQUIRED
     *
     * These tests document the CURRENT BEHAVIOR which violates the spec.
     * The code should be fixed to throw/fail validation when worker fields are missing.
     */
    it('should include worker fields when worker object is present and valid', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(baseDevice as SmartWatch);

      expect(result[0].worker).toBeDefined();
      expect(result[0].worker.workerId).toBe('W1001');
      expect(result[0].worker.workerName).toBe('John Doe');
      expect(result[0].worker.phone).toBe('+852 12345678');
    });

    it('[SPEC VIOLATION] currently returns "N/A" when worker object is missing (should fail validation)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice };
      delete device.worker;

      const result = await mapper.toCreate(device as unknown as SmartWatch);

      // CURRENT BEHAVIOR (violates spec):
      expect(result[0].worker.workerId).toBe('N/A');
      expect(result[0].worker.workerName).toBe('N/A');
      expect(result[0].worker.phone).toBe('N/A');
    });

    it('[SPEC VIOLATION] currently returns "N/A" when worker.id is null (should fail validation)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = {
        ...baseDevice,
        worker: {
          id: null,
          name: 'John Doe',
          phone: '+852 12345678',
        },
      };

      const result = await mapper.toCreate(device as unknown as SmartWatch);

      // CURRENT BEHAVIOR (violates spec):
      expect(result[0].worker.workerId).toBe('N/A');

      // EXPECTED BEHAVIOR per spec:
      // Should fail validation because worker.id is REQUIRED
    });

    it('[SPEC VIOLATION] currently returns "N/A" when worker.name is null (should fail validation)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = {
        ...baseDevice,
        worker: {
          id: 'W1001',
          name: null,
          phone: '+852 12345678',
        },
      };

      const result = await mapper.toCreate(device as unknown as SmartWatch);

      // CURRENT BEHAVIOR (violates spec):
      expect(result[0].worker.workerName).toBe('N/A');

      // EXPECTED BEHAVIOR per spec:
      // Should fail validation because worker.name is REQUIRED
    });

    it('[SPEC VIOLATION] currently returns "N/A" when worker.phone is null (should fail validation)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = {
        ...baseDevice,
        worker: {
          id: 'W1001',
          name: 'John Doe',
          phone: null,
        },
      };

      const result = await mapper.toCreate(device as unknown as SmartWatch);

      // CURRENT BEHAVIOR (violates spec):
      expect(result[0].worker.phone).toBe('N/A');

      // EXPECTED BEHAVIOR per spec:
      // Should fail validation because worker.phone is REQUIRED
    });

    it('[SPEC VIOLATION] currently returns "N/A" when worker.id is undefined (should fail validation)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = {
        ...baseDevice,
        worker: {
          id: undefined,
          name: 'John Doe',
          phone: '+852 12345678',
        },
      };

      const result = await mapper.toCreate(device as unknown as SmartWatch);

      // CURRENT BEHAVIOR (violates spec):
      expect(result[0].worker.workerId).toBe('N/A');
    });

    it('should handle worker with empty strings as N/A', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = {
        ...baseDevice,
        worker: {
          id: '',
          name: '',
          phone: '',
        },
      };

      const result = await mapper.toCreate(device as SmartWatch);

      expect(result[0].worker.workerId).toBe('N/A');
      expect(result[0].worker.workerName).toBe('N/A');
      expect(result[0].worker.phone).toBe('N/A');
    });
  });

  describe('Device Properties', () => {
    it('should include all device properties when present', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(baseDevice as SmartWatch);

      expect(result[0].deviceProperties.deviceSn).toBeDefined();
      expect(result[0].deviceProperties.deviceName).toBe('Smart Watch 001');
    });

    it('should handle device.name being null or undefined', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const deviceNoName = { ...baseDevice, name: null };
      const result = await mapper.toCreate(
        deviceNoName as unknown as SmartWatch,
      );

      expect(result[0].deviceProperties.deviceName).toBeDefined();
      // Current code behavior - may use fallback or undefined
    });

    it('should correctly encode device.id in deviceSn', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device1 = { ...baseDevice, id: 'abc-123' };
      const device2 = { ...baseDevice, id: 'xyz-789' };

      const result1 = await mapper.toCreate(device1 as SmartWatch);
      const result2 = await mapper.toCreate(device2 as SmartWatch);

      expect(result1[0].deviceProperties.deviceSn).toBe('SM.abc-123');
      expect(result2[0].deviceProperties.deviceSn).toBe('SM.xyz-789');
    });
  });

  describe('Input Format Variations', () => {
    it('should handle single SmartWatch object', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(baseDevice as SmartWatch);

      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(1);
    });

    it('should handle array of SmartWatch objects', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const devices = [
        { ...baseDevice, id: 'device-1' },
        { ...baseDevice, id: 'device-2' },
        { ...baseDevice, id: 'device-3' },
      ];

      const result = await mapper.toCreate(devices as SmartWatch[]);

      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(3);
      expect(result[0].deviceProperties.deviceSn).toBe('SM.device-1');
      expect(result[1].deviceProperties.deviceSn).toBe('SM.device-2');
      expect(result[2].deviceProperties.deviceSn).toBe('SM.device-3');
    });

    it('should return empty array when given empty array', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      // Test depends on implementation - may need adjustment
      const result = await mapper.toCreate([] as SmartWatch[]);

      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(0);
    });

    it('should handle array with multiple devices having mixed company codes', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-A': { siteId: 'MAPPED-A', cicSiteId: 100 },
        'SITE-B': { siteId: 'MAPPED-B', cicSiteId: 200 },
        'SITE-C': { siteId: 'MAPPED-C' }, // No cicSiteId
      });

      const devices = [
        { ...baseDevice, id: 'dev-1', company_code: 'SITE-A' },
        { ...baseDevice, id: 'dev-2', company_code: 'SITE-B' },
        { ...baseDevice, id: 'dev-3', company_code: 'SITE-C' },
        { ...baseDevice, id: 'dev-4', company_code: 'SITE-UNMAPPED' },
      ];

      const result = await mapper.toCreate(devices as SmartWatch[]);

      expect(result).toHaveLength(4);

      // Check first device
      expect(result[0].siteId).toBe('MAPPED-A');
      expect(result[0].cicSiteId).toBe(100);

      // Check second device
      expect(result[1].siteId).toBe('MAPPED-B');
      expect(result[1].cicSiteId).toBe(200);

      // Check third device (no cicSiteId in mapping)
      expect(result[2].siteId).toBe('MAPPED-C');
      expect(result[2].cicSiteId).toBeUndefined();

      // Check fourth device (not in mapping at all)
      expect(result[3].siteId).toBe('SITE-UNMAPPED');
      expect(result[3].cicSiteId).toBeUndefined();
    });
  });

  describe('toUpdate Method', () => {
    it('should return McpDeviceUpdate[] type with same structure as toCreate', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'SITE-001', cicSiteId: 1001 },
      });

      const result = await mapper.toUpdate(baseDevice as SmartWatch);

      expect(result).toHaveLength(1);
      expect(result[0].category4S).toBe('smart-monitoring-device');
      expect(result[0].siteId).toBe('SITE-001');
      expect(result[0].cicSiteId).toBe(1001);
      expect(result[0].deviceProperties).toBeDefined();
      expect(result[0].worker).toBeDefined();
    });

    it('should handle array input for toUpdate', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const devices = [
        { ...baseDevice, id: 'device-1' },
        { ...baseDevice, id: 'device-2' },
      ];

      const result = await mapper.toUpdate(devices as SmartWatch[]);

      expect(result).toHaveLength(2);
    });

    it('should use same company mapping logic in toUpdate', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'MAPPED-SITE', cicSiteId: 999 },
      });

      const result = await mapper.toUpdate(baseDevice as SmartWatch);

      expect(result[0].siteId).toBe('MAPPED-SITE');
      expect(result[0].cicSiteId).toBe(999);
    });
  });

  describe('toDelete Method', () => {
    it('should return only essential fields for deletion (no worker or deviceName)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'SITE-001', cicSiteId: 1001 },
      });

      const result = await mapper.toDelete(baseDevice as SmartWatch);

      expect(result).toHaveLength(1);
      expect(result[0].category4S).toBe('smart-monitoring-device');
      expect(result[0].siteId).toBe('SITE-001');
      expect(result[0].cicSiteId).toBe(1001);
      expect(result[0].deviceSn).toBeDefined();
      expect(result[0].deviceSn).toContain('SM.');

      // Should NOT include worker or deviceProperties.deviceName
      expect(result[0]).not.toHaveProperty('worker');
      expect(result[0]).not.toHaveProperty('deviceProperties');
    });

    it('should handle cicSiteId missing in toDelete', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toDelete(baseDevice as SmartWatch);

      expect(result[0].siteId).toBe('SITE-001');
      expect(result[0].cicSiteId).toBeUndefined();
      expect(result[0].cicSiteId).not.toBe(null);
    });

    it('should handle array input for toDelete', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const devices = [
        { ...baseDevice, id: 'device-1' },
        { ...baseDevice, id: 'device-2' },
      ];

      const result = await mapper.toDelete(devices as SmartWatch[]);

      expect(result).toHaveLength(2);
      expect(result[0].deviceSn).toBe('SM.device-1');
      expect(result[1].deviceSn).toBe('SM.device-2');
    });
  });

  describe('Edge Cases', () => {
    it('should handle device with special characters in id', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, id: 'device-@#$%^&*()' };
      const result = await mapper.toCreate(device as SmartWatch);

      expect(result[0].deviceProperties.deviceSn).toBe('SM.device-@#$%^&*()');
    });

    it('should check if additionalProperties.remark is passed', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCreate(baseDevice as SmartWatch);

      expect(result[0]).toHaveProperty('additionalProperties');
      expect(result[0].additionalProperties).toHaveProperty('remark');
      expect(result[0].additionalProperties?.remark).toBe(
        baseDevice.description,
      );
    });

    it('should verify all required top-level fields are present', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'SITE-001', cicSiteId: 1001 },
      });

      const result = await mapper.toCreate(baseDevice as SmartWatch);

      // Per CIC spec, these are required
      expect(result[0]).toHaveProperty('category4S');
      expect(result[0]).toHaveProperty('siteId');
      expect(result[0]).toHaveProperty('pushAt');
      expect(result[0]).toHaveProperty('deviceProperties');
      expect(result[0]).toHaveProperty('worker');

      // cicSiteId is optional
      // additionalProperties is optional
    });

    it('should handle timestamp being null or undefined', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const device = { ...baseDevice, timestamp: null };
      const result = await mapper.toCreate(device as SmartWatch);

      // pushAt should still be generated (uses new Date() in current implementation)
      expect(result[0].pushAt).toBeDefined();
      expect(result[0].pushAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    });
  });
});
