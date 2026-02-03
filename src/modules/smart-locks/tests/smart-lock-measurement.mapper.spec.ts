import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { SmartLockMeasurementMapper } from '../mappers/smart-lock-measurement.mapper';
import { CompanyService } from '../../company/services/company.service';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { SmartLockEvent } from '../entities/smart-lock-event.interface';

/* eslint-disable @typescript-eslint/unbound-method */
describe('SmartLockMeasurementMapper', () => {
  let mapper: SmartLockMeasurementMapper;
  let companyService: jest.Mocked<CompanyService>;

  const fixedDatetime = new Date('2023-11-19T12:00:00+08:00');

  const baseEvent: SmartLockEvent = {
    asset_id: 'SN123456',
    company_code: 'SITE-ABC',
    event_type: 'unlock',
    datetime: fixedDatetime,
    lock_status: false, // unlocked
    battery: 85,
    online_status: true,
    signal_strength: 90,
    longitude: 114.17722,
    latitude: 22.39643,
  };

  beforeEach(async () => {
    const mockCompanyService = {
      findAndMapCompanyCodeWithCicSiteId: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SmartLockMeasurementMapper,
        {
          provide: CompanyService,
          useValue: mockCompanyService,
        },
      ],
    }).compile();

    mapper = module.get<SmartLockMeasurementMapper>(SmartLockMeasurementMapper);
    companyService = module.get(CompanyService);
  });

  describe('toCmpMeasurements - CIC structure and types', () => {
    it('should output CIC-compliant key fields for a single valid event with mapping', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-ABC': { siteId: 'SITE-ABC', cicSiteId: 1001 },
      });

      const result = await mapper.toCmpMeasurements(baseEvent);

      expect(result).toHaveLength(1);
      const measurement = result[0];

      expect(measurement.category4S).toBe(CicDeviceCategory.LOCK_KEY);
      expect(measurement.category4S).toBe('lock-key');
      expect(measurement.siteId).toBe('SITE-ABC');
      expect(measurement.cicSiteId).toBe(1001);
      expect(measurement.deviceSn).toBe('LK.SN123456');
      expect(measurement.pushAt).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/,
      );
      expect(Array.isArray(measurement.measurements)).toBe(true);
      expect(measurement.measurements.length).toBeGreaterThan(0);
    });

    it('should always include category4S and deviceSn (never null/undefined/empty)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(baseEvent);

      expect(result).toHaveLength(1);
      const measurement = result[0];

      // category4S must always be present and valid
      expect(measurement.category4S).toBeDefined();
      expect(measurement.category4S).not.toBeNull();
      expect(measurement.category4S).not.toBe('');
      expect(measurement.category4S).toBe('lock-key');

      // deviceSn must always be present and valid
      expect(measurement.deviceSn).toBeDefined();
      expect(measurement.deviceSn).not.toBeNull();
      expect(measurement.deviceSn).not.toBe('');
      expect(measurement.deviceSn).toMatch(/^LK\./);
    });

    it('should use company_code as siteId and undefined cicSiteId when mapping is empty', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(baseEvent);

      expect(result[0].siteId).toBe('SITE-ABC');
      expect(result[0].cicSiteId).toBeUndefined();
    });

    it('should return empty array when passed empty array', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements([]);

      expect(result).toEqual([]);
      expect(result).toHaveLength(0);
    });

    it('should handle single event (non-array input)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-ABC': { siteId: 'SITE-ABC', cicSiteId: 1 },
      });

      const result = await mapper.toCmpMeasurements(baseEvent);

      expect(result).toHaveLength(1);
      expect(result[0].deviceSn).toBe('LK.SN123456');
    });
  });

  describe('toCmpMeasurements - all metricTypes', () => {
    it('should include lockEvent metric when lock_status is provided', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event: SmartLockEvent = {
        ...baseEvent,
        lock_status: true, // locked
      };
      const result = await mapper.toCmpMeasurements(event);

      const lockEventMetric = result[0].measurements.find(
        (m) => m.metricType === 'lockEvent',
      );
      expect(lockEventMetric).toBeDefined();
      expect(lockEventMetric?.dataType).toBe('string');
      expect(lockEventMetric?.value).toBe(true);
      expect(lockEventMetric?.unit).toBe('-');
      expect(lockEventMetric?.observedAt).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/,
      );
    });

    it('should include battery metric when battery is provided', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event: SmartLockEvent = {
        ...baseEvent,
        battery: 75,
      };
      const result = await mapper.toCmpMeasurements(event);

      const batteryMetric = result[0].measurements.find(
        (m) => m.metricType === 'battery',
      );
      expect(batteryMetric).toBeDefined();
      expect(batteryMetric?.dataType).toBe('number');
      expect(batteryMetric?.value).toBe(75);
      expect(batteryMetric?.unit).toBe('%');
      expect(batteryMetric?.observedAt).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/,
      );
    });

    it('should include onlineStatus metric when online_status is provided', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event: SmartLockEvent = {
        ...baseEvent,
        online_status: false,
      };
      const result = await mapper.toCmpMeasurements(event);

      const onlineStatusMetric = result[0].measurements.find(
        (m) => m.metricType === 'onlineStatus',
      );
      expect(onlineStatusMetric).toBeDefined();
      expect(onlineStatusMetric?.dataType).toBe('boolean');
      expect(onlineStatusMetric?.value).toBe(false);
      expect(onlineStatusMetric?.unit).toBe('-');
      expect(onlineStatusMetric?.observedAt).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/,
      );
    });

    it('should always include signalStrength metric (defaults to 100 if missing)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event: SmartLockEvent = {
        ...baseEvent,
        signal_strength: 85,
      };
      const result = await mapper.toCmpMeasurements(event);

      const signalStrengthMetric = result[0].measurements.find(
        (m) => m.metricType === 'signalStrength',
      );
      expect(signalStrengthMetric).toBeDefined();
      expect(signalStrengthMetric?.dataType).toBe('number');
      expect(signalStrengthMetric?.value).toBe(85);
      expect(signalStrengthMetric?.unit).toBe('%');
      expect(signalStrengthMetric?.observedAt).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/,
      );
    });

    it('should include all four metricTypes when all fields are provided', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event: SmartLockEvent = {
        ...baseEvent,
        lock_status: true,
        battery: 80,
        online_status: true,
        signal_strength: 95,
      };
      const result = await mapper.toCmpMeasurements(event);

      const metricTypes = result[0].measurements.map((m) => m.metricType);
      expect(metricTypes).toContain('lockEvent');
      expect(metricTypes).toContain('battery');
      expect(metricTypes).toContain('onlineStatus');
      expect(metricTypes).toContain('signalStrength');
      expect(result[0].measurements.length).toBe(4);
    });
  });

  describe('toCmpMeasurements - missing data scenarios', () => {
    it('should exclude lockEvent metric when lock_status is null', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event: SmartLockEvent = {
        ...baseEvent,
        lock_status: null as unknown as boolean,
      };
      const result = await mapper.toCmpMeasurements(event);

      const lockEventMetric = result[0].measurements.find(
        (m) => m.metricType === 'lockEvent',
      );
      expect(lockEventMetric).toBeUndefined();
    });

    it('should exclude lockEvent metric when lock_status is undefined', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = {
        ...baseEvent,
        lock_status: undefined,
      } as SmartLockEvent;
      const result = await mapper.toCmpMeasurements(event);

      const lockEventMetric = result[0].measurements.find(
        (m) => m.metricType === 'lockEvent',
      );
      expect(lockEventMetric).toBeUndefined();
    });

    it('should exclude battery metric when battery is null', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event: SmartLockEvent = {
        ...baseEvent,
        battery: null,
      };
      const result = await mapper.toCmpMeasurements(event);

      const batteryMetric = result[0].measurements.find(
        (m) => m.metricType === 'battery',
      );
      expect(batteryMetric).toBeUndefined();
    });

    it('should exclude battery metric when battery is undefined', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = {
        ...baseEvent,
        battery: undefined,
      } as SmartLockEvent;
      const result = await mapper.toCmpMeasurements(event);

      const batteryMetric = result[0].measurements.find(
        (m) => m.metricType === 'battery',
      );
      expect(batteryMetric).toBeUndefined();
    });

    it('should exclude onlineStatus metric when online_status is null', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event: SmartLockEvent = {
        ...baseEvent,
        online_status: null,
      };
      const result = await mapper.toCmpMeasurements(event);

      const onlineStatusMetric = result[0].measurements.find(
        (m) => m.metricType === 'onlineStatus',
      );
      expect(onlineStatusMetric).toBeUndefined();
    });

    it('should exclude onlineStatus metric when online_status is undefined', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = {
        ...baseEvent,
        online_status: undefined,
      } as SmartLockEvent;
      const result = await mapper.toCmpMeasurements(event);

      const onlineStatusMetric = result[0].measurements.find(
        (m) => m.metricType === 'onlineStatus',
      );
      expect(onlineStatusMetric).toBeUndefined();
    });

    it('should default signalStrength to 100 when signal_strength is null', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event: SmartLockEvent = {
        ...baseEvent,
        signal_strength: null,
      };
      const result = await mapper.toCmpMeasurements(event);

      const signalStrengthMetric = result[0].measurements.find(
        (m) => m.metricType === 'signalStrength',
      );
      expect(signalStrengthMetric).toBeDefined();
      expect(signalStrengthMetric?.value).toBe(100);
    });

    it('should default signalStrength to 100 when signal_strength is undefined', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = {
        ...baseEvent,
        signal_strength: undefined,
      } as SmartLockEvent;
      const result = await mapper.toCmpMeasurements(event);

      const signalStrengthMetric = result[0].measurements.find(
        (m) => m.metricType === 'signalStrength',
      );
      expect(signalStrengthMetric).toBeDefined();
      expect(signalStrengthMetric?.value).toBe(100);
    });

    it('should include only signalStrength when all other metrics are missing', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event: SmartLockEvent = {
        asset_id: 'SN123456',
        company_code: 'SITE-ABC',
        event_type: 'unlock',
        datetime: fixedDatetime,
        lock_status: null as unknown as boolean,
        battery: null,
        online_status: null,
        signal_strength: null,
      };
      const result = await mapper.toCmpMeasurements(event);

      expect(result[0].measurements.length).toBe(1);
      expect(result[0].measurements[0].metricType).toBe('signalStrength');
      expect(result[0].measurements[0].value).toBe(100);
    });
  });

  describe('toCmpMeasurements - cicSiteId scenarios', () => {
    it('should include cicSiteId when mapping provides it', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-ABC': { siteId: 'SITE-ABC', cicSiteId: 1001 },
      });

      const result = await mapper.toCmpMeasurements(baseEvent);

      expect(result[0].cicSiteId).toBe(1001);
      expect(typeof result[0].cicSiteId).toBe('number');
    });

    it('should have undefined cicSiteId when mapping does not provide it', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-ABC': { siteId: 'SITE-ABC' }, // no cicSiteId
      });

      const result = await mapper.toCmpMeasurements(baseEvent);

      expect(result[0].cicSiteId).toBeUndefined();
    });

    it('should have undefined cicSiteId when mapping is completely missing', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(baseEvent);

      expect(result[0].cicSiteId).toBeUndefined();
    });

    it('should handle cicSiteId correctly for multiple events with different mappings', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-ABC': { siteId: 'SITE-ABC', cicSiteId: 100 },
        'SITE-XYZ': { siteId: 'SITE-XYZ', cicSiteId: 200 },
        'SITE-NOMAP': { siteId: 'SITE-NOMAP' }, // no cicSiteId
      });

      const events: SmartLockEvent[] = [
        { ...baseEvent, company_code: 'SITE-ABC' },
        { ...baseEvent, company_code: 'SITE-XYZ', asset_id: 'SN-X' },
        { ...baseEvent, company_code: 'SITE-NOMAP', asset_id: 'SN-N' },
      ];
      const result = await mapper.toCmpMeasurements(events);

      expect(result).toHaveLength(3);
      expect(result[0].cicSiteId).toBe(100);
      expect(result[1].cicSiteId).toBe(200);
      expect(result[2].cicSiteId).toBeUndefined();
    });
  });

  describe('toCmpMeasurements - grouping and array handling', () => {
    it('should group events by device (company_code + asset_id)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-ABC': { siteId: 'SITE-ABC', cicSiteId: 1 },
      });

      const events: SmartLockEvent[] = [
        { ...baseEvent, datetime: new Date('2023-11-19T10:00:00+08:00') },
        { ...baseEvent, datetime: new Date('2023-11-19T12:00:00+08:00') },
        {
          ...baseEvent,
          asset_id: 'SN789',
          datetime: new Date('2023-11-19T11:00:00+08:00'),
        },
      ];
      const result = await mapper.toCmpMeasurements(events);

      expect(result).toHaveLength(2);
      expect(result[0].deviceSn).toBe('LK.SN123456');
      expect(result[1].deviceSn).toBe('LK.SN789');
    });

    it('should use latest event datetime for pushAt when multiple events for same device', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-ABC': { siteId: 'SITE-ABC', cicSiteId: 1 },
      });

      const latestDatetime = new Date('2023-11-19T15:00:00+08:00');
      const events: SmartLockEvent[] = [
        { ...baseEvent, datetime: new Date('2023-11-19T10:00:00+08:00') },
        { ...baseEvent, datetime: new Date('2023-11-19T12:00:00+08:00') },
        { ...baseEvent, datetime: latestDatetime },
      ];
      const result = await mapper.toCmpMeasurements(events);

      expect(result).toHaveLength(1);
      expect(result[0].pushAt).toBeDefined();
      // pushAt should be based on latest event (15:00:00)
      expect(new Date(result[0].pushAt).getTime()).toBeGreaterThanOrEqual(
        latestDatetime.getTime() - 1000, // allow 1s tolerance for formatting
      );
    });

    it('should call findAndMapCompanyCodeWithCicSiteId with unique company codes', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-ABC': { siteId: 'SITE-ABC', cicSiteId: 1 },
        'SITE-XYZ': { siteId: 'SITE-XYZ', cicSiteId: 2 },
      });

      const events: SmartLockEvent[] = [
        { ...baseEvent, company_code: 'SITE-ABC' },
        { ...baseEvent, company_code: 'SITE-ABC' }, // duplicate
        { ...baseEvent, company_code: 'SITE-XYZ', asset_id: 'SN-X' },
      ];
      await mapper.toCmpMeasurements(events);

      expect(
        companyService.findAndMapCompanyCodeWithCicSiteId,
      ).toHaveBeenCalledWith(['SITE-ABC', 'SITE-XYZ']);
    });
  });

  describe('toCmpMeasurements - edge cases', () => {
    it('should throw BadRequestException when asset_id is empty (deviceSn cannot be created)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = { ...baseEvent, asset_id: '' };

      await expect(mapper.toCmpMeasurements(event)).rejects.toThrow(
        BadRequestException,
      );
      await expect(mapper.toCmpMeasurements(event)).rejects.toThrow(
        'category4S and deviceSn are required',
      );
    });

    it('should always have category4S and deviceSn for all results in array', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-ABC': { siteId: 'SITE-ABC', cicSiteId: 1 },
        'SITE-XYZ': { siteId: 'SITE-XYZ', cicSiteId: 2 },
      });

      const events: SmartLockEvent[] = [
        { ...baseEvent, asset_id: 'SN001' },
        { ...baseEvent, company_code: 'SITE-XYZ', asset_id: 'SN002' },
      ];
      const result = await mapper.toCmpMeasurements(events);

      result.forEach((measurement) => {
        // category4S must always be present
        expect(measurement.category4S).toBeDefined();
        expect(measurement.category4S).not.toBeNull();
        expect(measurement.category4S).not.toBe('');
        expect(measurement.category4S).toBe('lock-key');

        // deviceSn must always be present
        expect(measurement.deviceSn).toBeDefined();
        expect(measurement.deviceSn).not.toBeNull();
        expect(measurement.deviceSn).not.toBe('');
        expect(measurement.deviceSn).toMatch(/^LK\./);
      });
    });

    it('should handle events with only required fields', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const minimalEvent: SmartLockEvent = {
        asset_id: 'SN123456',
        company_code: 'SITE-ABC',
        event_type: 'unlock',
        datetime: fixedDatetime,
        lock_status: false,
      };
      const result = await mapper.toCmpMeasurements(minimalEvent);

      expect(result).toHaveLength(1);
      // Verify category4S and deviceSn are present even with minimal data
      expect(result[0].category4S).toBeDefined();
      expect(result[0].category4S).toBe('lock-key');
      expect(result[0].deviceSn).toBeDefined();
      expect(result[0].deviceSn).toBe('LK.SN123456');
      expect(result[0].measurements.length).toBeGreaterThanOrEqual(1); // at least signalStrength
      expect(
        result[0].measurements.some((m) => m.metricType === 'signalStrength'),
      ).toBe(true);
    });
  });
});
