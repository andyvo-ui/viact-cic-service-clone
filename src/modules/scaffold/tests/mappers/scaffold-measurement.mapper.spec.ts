/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { ScaffoldMeasurementMapper } from '../../mappers/scaffold-measurement.mapper';
import { CompanyService } from '../../../company/services/company.service';
import { CicDeviceCategory } from '../../../mcp/enums/device-category.enum';
import { ScaffoldDeviceStatus } from '../../enums/ScaffoldDeviceStatus';
import {
  createMockScaffoldAlert,
  createPastDate,
  createFutureDate,
} from '../helpers/mock-factories';

describe('ScaffoldMeasurementMapper', () => {
  let mapper: ScaffoldMeasurementMapper;
  let companyService: jest.Mocked<CompanyService>;

  beforeEach(async () => {
    const mockCompanyService = {
      findAndMapCompanyCodeWithCicSiteId: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ScaffoldMeasurementMapper,
        {
          provide: CompanyService,
          useValue: mockCompanyService,
        },
      ],
    }).compile();

    mapper = module.get<ScaffoldMeasurementMapper>(ScaffoldMeasurementMapper);
    companyService = module.get(CompanyService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('toCmpMeasurements', () => {
    it('should map single alert to CmpMeasurementRequestDto array', async () => {
      const mockAlert = createMockScaffoldAlert();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toCmpMeasurements(mockAlert);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        category4S: CicDeviceCategory.SCAFFOLD_COUPLER,
        siteId: 'XPC',
        cicSiteId: 123,
        deviceSn: 'SC.34cdb08fab3a',
      });
      expect(result[0].pushAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      expect(result[0].measurements).toHaveLength(1);
      expect(result[0].measurements[0]).toMatchObject({
        metricType: 'battery',
        dataType: 'number',
        value: 95,
        unit: '%',
      });
      expect(result[0].additionalMeasurements).toBeDefined();
      expect(result[0].additionalMeasurements).toHaveLength(6);
      expect(result[0].additionalProperties).toMatchObject({
        coordinateSystem: 'N/A',
      });
    });

    it('should map array of alerts to CmpMeasurementRequestDto array', async () => {
      const mockAlerts = [
        createMockScaffoldAlert({ id: 'alert-1', device_id: 'DEV-001' }),
        createMockScaffoldAlert({ id: 'alert-2', device_id: 'DEV-002' }),
      ];

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCmpMeasurements(mockAlerts);

      expect(result).toHaveLength(2);
      expect(result[0].deviceSn).toBe('SC.DEV-001');
      expect(result[1].deviceSn).toBe('SC.DEV-002');
    });

    it('should return empty array if input is empty', async () => {
      const result = await mapper.toCmpMeasurements([]);

      expect(result).toHaveLength(0);
    });

    it('should group alerts by device (device_id + company_code)', async () => {
      const mockAlerts = [
        createMockScaffoldAlert({
          id: 'alert-1',
          device_id: 'DEV-001',
          company_code: 'XPC',
        }),
        createMockScaffoldAlert({
          id: 'alert-2',
          device_id: 'DEV-001',
          company_code: 'XPC',
        }),
        createMockScaffoldAlert({
          id: 'alert-3',
          device_id: 'DEV-002',
          company_code: 'XPC',
        }),
      ];

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCmpMeasurements(mockAlerts);

      // Should group by device, so 2 devices = 2 results
      expect(result).toHaveLength(2);
      const device1Results = result.filter((r) => r.deviceSn === 'SC.DEV-001');
      const device2Results = result.filter((r) => r.deviceSn === 'SC.DEV-002');
      expect(device1Results).toHaveLength(1);
      expect(device2Results).toHaveLength(1);
    });

    it('should use latest alert timestamp for each device group', async () => {
      const olderDate = createPastDate(10);
      const newerDate = new Date();

      const mockAlerts = [
        createMockScaffoldAlert({
          id: 'alert-1',
          device_id: 'DEV-001',
          timestamp: olderDate,
          battery_percentage: 80,
        }),
        createMockScaffoldAlert({
          id: 'alert-2',
          device_id: 'DEV-001',
          timestamp: newerDate,
          battery_percentage: 90,
        }),
      ];

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCmpMeasurements(mockAlerts);

      expect(result).toHaveLength(1);
      // Should use latest alert (newerDate) which has battery_percentage: 90
      expect(result[0].measurements[0].value).toBe(90);
    });

    it('should map all sensor metrics correctly', async () => {
      const mockAlert = createMockScaffoldAlert({
        angle: 10,
        angle_deviation: 5,
        normal_angle: 0,
        temperature: 25,
        humidity: 60,
        pressure: 1013,
        battery_percentage: 85,
      });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCmpMeasurements(mockAlert);

      expect(result[0].measurements[0]).toMatchObject({
        metricType: 'battery',
        value: 85,
      });

      const additionalMetrics = result[0].additionalMeasurements!;
      expect(additionalMetrics).toHaveLength(6);
      expect(
        additionalMetrics.find((m) => m.metricType === 'angle'),
      ).toMatchObject({
        value: 10,
        unit: 'deg',
      });
      expect(
        additionalMetrics.find((m) => m.metricType === 'angleDeviation'),
      ).toMatchObject({
        value: 5,
        unit: 'deg',
      });
      expect(
        additionalMetrics.find((m) => m.metricType === 'temperature'),
      ).toMatchObject({
        value: 25,
        unit: 'Cel',
      });
      expect(
        additionalMetrics.find((m) => m.metricType === 'humidity'),
      ).toMatchObject({
        value: 60,
        unit: '%',
      });
      expect(
        additionalMetrics.find((m) => m.metricType === 'pressure'),
      ).toMatchObject({
        value: 1013,
        unit: 'Pa',
      });
      expect(
        additionalMetrics.find((m) => m.metricType === 'normalAngle'),
      ).toMatchObject({
        value: 0,
        unit: 'deg',
      });
    });

    it('should default missing sensor values to 0', async () => {
      const mockAlert = createMockScaffoldAlert({
        angle: undefined,
        angle_deviation: undefined,
        temperature: undefined,
        humidity: undefined,
        pressure: undefined,
        normal_angle: undefined,
        battery_percentage: undefined,
      });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCmpMeasurements(mockAlert);

      expect(result[0].measurements[0].value).toBe(0);
      const additionalMetrics = result[0].additionalMeasurements!;
      expect(additionalMetrics.every((m) => m.value === 0)).toBe(true);
    });

    it('should use company_code as siteId if mapping not found', async () => {
      const mockAlert = createMockScaffoldAlert();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(mockAlert);

      expect(result[0].siteId).toBe('XPC');
      expect(result[0].cicSiteId).toBeUndefined();
    });

    it('should handle multiple company codes', async () => {
      const mockAlerts = [
        createMockScaffoldAlert({
          company_code: 'XPC',
          device_id: 'DEV-001',
        }),
        createMockScaffoldAlert({
          company_code: 'YPC',
          device_id: 'DEV-002',
        }),
      ];

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
        YPC: { siteId: 'YPC', cicSiteId: 456 },
      });

      const result = await mapper.toCmpMeasurements(mockAlerts);

      expect(result).toHaveLength(2);
      expect(result[0].siteId).toBe('XPC');
      expect(result[0].cicSiteId).toBe(123);
      expect(result[1].siteId).toBe('YPC');
      expect(result[1].cicSiteId).toBe(456);
    });

    it('should set observedAt from alert timestamp', async () => {
      const testDate = new Date('2025-10-01T10:25:30.000Z');
      const mockAlert = createMockScaffoldAlert({ timestamp: testDate });

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCmpMeasurements(mockAlert);

      expect(result[0].measurements[0].observedAt).toBeDefined();
      expect(result[0].measurements[0].observedAt).toMatch(
        /^\d{4}-\d{2}-\d{2}T/,
      );
      // All metrics should have same observedAt
      result[0].additionalMeasurements!.forEach((metric) => {
        expect(metric.observedAt).toBe(result[0].measurements[0].observedAt);
      });
    });

    it('should set pushAt to current time', async () => {
      const mockAlert = createMockScaffoldAlert();
      const beforeTime = new Date().toISOString();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCmpMeasurements(mockAlert);
      const afterTime = new Date().toISOString();

      expect(result[0].pushAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      expect(result[0].pushAt >= beforeTime).toBe(true);
      expect(result[0].pushAt <= afterTime).toBe(true);
    });

    it('should set coordinateSystem to N/A in additionalProperties', async () => {
      const mockAlert = createMockScaffoldAlert();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCmpMeasurements(mockAlert);

      expect(result[0].additionalProperties).toMatchObject({
        coordinateSystem: 'N/A',
      });
    });

    it('should handle alerts with different statuses', async () => {
      const mockAlerts = [
        createMockScaffoldAlert({
          status: ScaffoldDeviceStatus.NORMAL,
        }),
        createMockScaffoldAlert({
          status: ScaffoldDeviceStatus.P1_ALERT,
          device_id: 'DEV-002',
        }),
      ];

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCmpMeasurements(mockAlerts);

      expect(result).toHaveLength(2);
      // Status should not affect measurement mapping
      expect(result[0].measurements).toBeDefined();
      expect(result[1].measurements).toBeDefined();
    });
  });
});
