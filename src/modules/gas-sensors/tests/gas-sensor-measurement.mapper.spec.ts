import { Test, TestingModule } from '@nestjs/testing';
import { GasSensorMeasurementMapper } from '../mappers/gas-sensor-measurement.mapper';
import { CompanyService } from '../../company/services/company.service';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { GasMeterEvent } from '../entities/gas-meter-event.interface';

describe('GasSensorMeasurementMapper', () => {
  let mapper: GasSensorMeasurementMapper;
  let companyService: jest.Mocked<CompanyService>;

  // Valid GasMeterEvent with all fields populated
  const validEvent: GasMeterEvent = {
    id: 'event-001',
    date_last_seen_utc: '2025-01-06T10:30:00+08:00',
    sn: 'GAS-SN-001',
    company_code: 'SITE-001',
    h2s_reading: 0.5,
    co_reading: 0.2,
    o2_reading: 20.9,
    lel_reading: 5,
    ch4_reading: 0.1,
    co2_reading: 400,
    pm25_reading: 15,
    temperature_reading: 22,
    humidity_reading: 50,
    ch2o_reading: 0.03, // Not mapped to CIC spec
    so2_reading: 0.01, // Not mapped to CIC spec
    offline_reading: 0, // 0 = online (true)
    latitude: 22.711811,
    longitude: 114.366421,
    source: 'gas-meter-001',
    lel_m_reading: null,
    pm10_reading: 35,
    windSpeed_reading: 2.5,
    illuminance_reading: 35,
  };

  // Event with all readings as null (to test default value logic)
  const eventAllNull: GasMeterEvent = {
    id: 'event-002',
    date_last_seen_utc: '2025-01-06T11:00:00+08:00',
    sn: 'GAS-SN-002',
    company_code: 'SITE-001',
    h2s_reading: null,
    co_reading: null,
    o2_reading: null,
    lel_reading: null,
    ch4_reading: null,
    co2_reading: null,
    pm25_reading: null,
    temperature_reading: null,
    humidity_reading: null,
    ch2o_reading: null,
    so2_reading: null,
    offline_reading: 0,
    latitude: null,
    longitude: null,
    source: 'gas-meter-002',
    lel_m_reading: null,
  };

  // Event with offline status
  const eventOffline: GasMeterEvent = {
    ...validEvent,
    id: 'event-003',
    offline_reading: 1, // >0 = offline (false)
  };

  beforeEach(async () => {
    const mockCompanyService = {
      findAndMapCompanyCodeWithCicSiteId: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GasSensorMeasurementMapper,
        {
          provide: CompanyService,
          useValue: mockCompanyService,
        },
      ],
    }).compile();

    mapper = module.get<GasSensorMeasurementMapper>(GasSensorMeasurementMapper);
    companyService = module.get(CompanyService);
  });

  describe('CIC API Structure Compliance', () => {
    it('should output CIC-compliant structure for confined-space measurements', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'SITE-001', cicSiteId: 1001 },
      });

      const result = await mapper.toCmpMeasurements(validEvent);

      expect(result).toHaveLength(1);
      const measurement = result[0];

      // Spec page 5850-5873: Key fields validation
      expect(measurement.category4S).toBe('confined-space');
      expect(measurement.siteId).toBe('SITE-001');
      expect(measurement.cicSiteId).toBe(1001);
      expect(measurement.deviceSn).toContain('CS.');

      // pushAt should be valid ISO 8601 format with timezone
      expect(measurement.pushAt).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/,
      );

      // measurements array (CIC standard)
      expect(Array.isArray(measurement.measurements)).toBe(true);
      expect(measurement.measurements.length).toBeGreaterThan(0);
      measurement.measurements.forEach((m) => {
        expect(m).toHaveProperty('metricType');
        expect(typeof m.metricType).toBe('string');
        expect(m).toHaveProperty('dataType');
        expect(['number', 'string', 'integer', 'boolean', 'object']).toContain(
          m.dataType,
        );
        expect(m).toHaveProperty('value');
        expect(m).toHaveProperty('unit');
        expect(typeof m.unit).toBe('string');
        expect(m).toHaveProperty('observedAt');
        expect(m.observedAt).toMatch(
          /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/,
        );
      });

      // additionalMeasurements (CIC standard optional array)
      expect(Array.isArray(measurement.additionalMeasurements)).toBe(true);
      (measurement.additionalMeasurements ?? []).forEach((m) => {
        expect(m).toHaveProperty('metricType');
        expect(typeof m.metricType).toBe('string');
        expect(m).toHaveProperty('dataType');
        expect(['number', 'string', 'integer', 'boolean', 'object']).toContain(
          m.dataType,
        );
        expect(m).toHaveProperty('value');
        expect(m).toHaveProperty('unit');
        expect(m).toHaveProperty('observedAt');
        expect(m.observedAt).toMatch(
          /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/,
        );
      });

      // additionalProperties: current implementation sets coordinateSystem only (optional in CIC spec)
      expect(measurement.additionalProperties).toBeDefined();
      expect(measurement.additionalProperties).toHaveProperty(
        'coordinateSystem',
      );
      expect(measurement.additionalProperties?.coordinateSystem).toBe('N/A');
    });

    it('should verify category4S is exactly "confined-space"', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(validEvent);

      expect(result[0].category4S).toBe('confined-space');
      expect(result[0].category4S).not.toBe('CONFINED_SPACE');
      expect(result[0].category4S).not.toBe('gas-sensor');
    });

    it('should encode deviceSn with CS. prefix', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(validEvent);

      expect(result[0].deviceSn).toContain('CS.');
      expect(result[0].deviceSn).toContain('GAS-SN-001');
      expect(result[0].deviceSn).toBe('CS.GAS-SN-001');
    });
  });

  describe('Key Measurement Fields (spec page 5933-5946)', () => {
    it('should map temperature with correct unit "Cel (°C)"', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(validEvent);

      const temp = result[0].measurements.find(
        (m) => m.metricType === 'temperature',
      );
      expect(temp).toBeDefined();
      expect(temp?.dataType).toBe('number');
      expect(temp?.value).toBe(22);
      expect(temp?.unit).toBe('Cel (°C)'); // Spec page 5935: exact format with parentheses
      expect(temp?.unit).not.toBe('Cel');
      expect(temp?.unit).not.toBe('°C');
    });

    it('should map o2 with correct unit "%VOL"', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(validEvent);

      const o2 = result[0].measurements.find((m) => m.metricType === 'o2');
      expect(o2).toBeDefined();
      expect(o2?.dataType).toBe('number');
      expect(o2?.value).toBe(20.9);
      expect(o2?.unit).toBe('%VOL'); // Spec page 5936: not just "%"
    });

    it('should map pm10 with correct unit "µg/m³" when value exists', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements({
        ...validEvent,
        pm10_reading: 35,
      });

      const pm10 = result[0].measurements.find((m) => m.metricType === 'pm10');
      expect(pm10).toBeDefined();
      expect(pm10?.dataType).toBe('number');
      expect(pm10?.value).toBe(35);
      expect(pm10?.unit).toBe('µg/m³');
      expect(pm10?.unit).not.toBe('ug/m3');
    });

    it('should map pm25 with correct unit "µg/m³"', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(validEvent);

      const pm25 = result[0].measurements.find((m) => m.metricType === 'pm25');
      expect(pm25).toBeDefined();
      expect(pm25?.dataType).toBe('number');
      expect(pm25?.value).toBe(15);
      expect(pm25?.unit).toBe('µg/m³'); // Spec page 5938: micro sign µ (U+00B5)
    });

    it('should map humidity with correct unit "%RH"', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(validEvent);

      const humidity = result[0].measurements.find(
        (m) => m.metricType === 'humidity',
      );
      expect(humidity).toBeDefined();
      expect(humidity?.dataType).toBe('number');
      expect(humidity?.value).toBe(50);
      expect(humidity?.unit).toBe('%RH'); // Spec page 5939: not just "%"
    });

    it('should map h2s with correct unit "ppm"', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(validEvent);

      const h2s = result[0].measurements.find((m) => m.metricType === 'h2s');
      expect(h2s).toBeDefined();
      expect(h2s?.dataType).toBe('number');
      expect(h2s?.value).toBe(0.5);
      expect(h2s?.unit).toBe('ppm'); // Spec page 5940
    });

    it('should map co with correct unit "ppm"', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(validEvent);

      const co = result[0].measurements.find((m) => m.metricType === 'co');
      expect(co).toBeDefined();
      expect(co?.dataType).toBe('number');
      expect(co?.value).toBe(0.2);
      expect(co?.unit).toBe('ppm'); // Spec page 5941
    });

    it('should map co2 with correct unit "ppm"', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(validEvent);

      const co2 = result[0].measurements.find((m) => m.metricType === 'co2');
      expect(co2).toBeDefined();
      expect(co2?.dataType).toBe('number');
      expect(co2?.value).toBe(400);
      expect(co2?.unit).toBe('ppm'); // Spec page 5942
    });

    it('should map ch4 with correct unit "%VOL"', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(validEvent);

      const ch4 = result[0].measurements.find((m) => m.metricType === 'ch4');
      expect(ch4).toBeDefined();
      expect(ch4?.dataType).toBe('number');
      expect(ch4?.value).toBe(0.1);
      expect(ch4?.unit).toBe('%VOL'); // Spec page 5943
    });

    it('should map lel with correct unit "%LEL"', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(validEvent);

      const lel = result[0].measurements.find((m) => m.metricType === 'lel');
      expect(lel).toBeDefined();
      expect(lel?.dataType).toBe('number');
      expect(lel?.value).toBe(5);
      expect(lel?.unit).toBe('%LEL'); // Spec page 5944
    });

    it('should map onlineStatus as boolean with empty unit', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(validEvent);

      const online = result[0].measurements.find(
        (m) => m.metricType === 'onlineStatus',
      );
      expect(online).toBeDefined();
      expect(online?.dataType).toBe('boolean');
      expect(online?.value).toBe(true); // offline_reading=0 → online=true
      expect(online?.unit).toBe(''); // Spec page 5946: empty string
    });
  });

  describe('Measurement Field Behavior (All Fields Optional)', () => {
    it('should skip pm10 when null (no default to 0)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(eventAllNull);

      const pm10 = result[0].measurements.find((m) => m.metricType === 'pm10');

      // pm10 is only included if GasMeterEvent has a value (no default to 0)
      expect(pm10).toBeUndefined();
    });

    it('should include pm10 when value exists in GasMeterEvent', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements({
        ...validEvent,
        pm10_reading: 35,
      });

      const pm10 = result[0].measurements.find((m) => m.metricType === 'pm10');
      expect(pm10).toBeDefined();
      expect(pm10?.value).toBe(35);
      expect(pm10?.unit).toBe('µg/m³');
      expect(pm10?.dataType).toBe('number');
    });

    it('should skip windSpeed when null (no default to 0)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(eventAllNull);

      const windSpeed = result[0].measurements.find(
        (m) => m.metricType === 'windSpeed',
      );

      // windSpeed is only included if GasMeterEvent has a value (no default to 0)
      expect(windSpeed).toBeUndefined();
    });

    it('should skip all fields when null (consistent behavior)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(eventAllNull);

      // All fields should be skipped when null
      const h2s = result[0].measurements.find((m) => m.metricType === 'h2s');
      const co = result[0].measurements.find((m) => m.metricType === 'co');
      const o2 = result[0].measurements.find((m) => m.metricType === 'o2');
      const pm10 = result[0].measurements.find((m) => m.metricType === 'pm10');
      const windSpeed = result[0].measurements.find(
        (m) => m.metricType === 'windSpeed',
      );

      expect(h2s).toBeUndefined();
      expect(co).toBeUndefined();
      expect(o2).toBeUndefined();
      expect(pm10).toBeUndefined();
      expect(windSpeed).toBeUndefined();
    });
  });

  describe('Offline to Online Status Transformation', () => {
    it('should transform offline_reading=0 to onlineStatus=true', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(validEvent);

      const online = result[0].measurements.find(
        (m) => m.metricType === 'onlineStatus',
      );
      expect(online?.value).toBe(true);
    });

    it('should transform offline_reading=1 to onlineStatus=false', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(eventOffline);

      const online = result[0].measurements.find(
        (m) => m.metricType === 'onlineStatus',
      );
      expect(online?.value).toBe(false);
    });

    it('should transform offline_reading>1 to onlineStatus=false', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const eventOffline2: GasMeterEvent = {
        ...validEvent,
        offline_reading: 5,
      };

      const result = await mapper.toCmpMeasurements(eventOffline2);

      const online = result[0].measurements.find(
        (m) => m.metricType === 'onlineStatus',
      );
      expect(online?.value).toBe(false);
    });
  });

  describe('Optional Fields: windSpeed and Illuminance', () => {
    it('should skip windSpeed field when null (optional per spec page 5945)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(eventAllNull);

      // windSpeed is OPTIONAL - should be skipped when null
      const windSpeed = result[0].measurements.find(
        (m) => m.metricType === 'windSpeed',
      );

      expect(windSpeed).toBeUndefined(); // Correctly skipped when null
    });

    it('should map windSpeed with correct unit "m/s" when present', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const eventWithWindSpeed: GasMeterEvent = {
        ...validEvent,
        windSpeed_reading: 2.5,
      };

      const result = await mapper.toCmpMeasurements(eventWithWindSpeed);

      const windSpeed = result[0].measurements.find(
        (m) => m.metricType === 'windSpeed',
      );
      expect(windSpeed).toBeDefined();
      expect(windSpeed?.dataType).toBe('number');
      expect(windSpeed?.value).toBe(2.5);
      expect(windSpeed?.unit).toBe('m/s');
    });

    it('should skip illuminance field when not present (optional behavior)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(eventAllNull);

      // Illuminance is OPTIONAL - should be skipped when null
      const measurements = result[0].additionalMeasurements || [];
      const illuminance = measurements.find(
        (m) => m.metricType === 'Illuminance',
      );

      expect(illuminance).toBeUndefined(); // Correctly skipped when null
    });

    it('should map illuminance with correct unit "lux" when value exists', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements({
        ...validEvent,
        illuminance_reading: 35,
      });
      const measurements = result[0].additionalMeasurements || [];

      const illuminance = measurements.find(
        (m) => m.metricType === 'Illuminance',
      );
      expect(illuminance).toBeDefined();
      expect(illuminance?.dataType).toBe('number');
      expect(illuminance?.value).toBe(35);
      expect(illuminance?.unit).toBe('lux');
    });
  });

  describe('additionalProperties (CIC spec page 5927-5930)', () => {
    it('should set coordinateSystem in additionalProperties (current implementation)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(validEvent);

      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties).toHaveProperty('coordinateSystem');
      expect(result[0].additionalProperties?.coordinateSystem).toBe('N/A');
    });

    it('should include coordinateSystem in additionalProperties even when event has no location', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(eventAllNull);

      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.coordinateSystem).toBe('N/A');
    });
  });

  describe('Event Grouping by Device', () => {
    it('should group multiple events by same device and use latest event', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const olderEvent: GasMeterEvent = {
        ...validEvent,
        id: 'event-older',
        date_last_seen_utc: '2025-01-06T10:00:00+08:00',
        temperature_reading: 20,
      };

      const newerEvent: GasMeterEvent = {
        ...validEvent,
        id: 'event-newer',
        date_last_seen_utc: '2025-01-06T10:30:00+08:00',
        temperature_reading: 25,
      };

      const result = await mapper.toCmpMeasurements([olderEvent, newerEvent]);

      // Should use latest event (newerEvent)
      expect(result).toHaveLength(1);
      const temp = result[0].measurements.find(
        (m) => m.metricType === 'temperature',
      );
      expect(temp?.value).toBe(25); // From newer event
    });

    it('should separate measurements for different devices', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event2: GasMeterEvent = {
        ...validEvent,
        id: 'event-002',
        sn: 'GAS-SN-002',
      };

      const result = await mapper.toCmpMeasurements([validEvent, event2]);

      expect(result).toHaveLength(2);
      expect(result[0].deviceSn).toBe('CS.GAS-SN-001');
      expect(result[1].deviceSn).toBe('CS.GAS-SN-002');
    });

    it('should return empty array for empty input', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements([]);

      expect(result).toHaveLength(0);
    });
  });

  describe('Company Mapping Scenarios', () => {
    it('should use mapped siteId and cicSiteId when mapping exists', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'MAPPED-SITE-001', cicSiteId: 1001 },
      });

      const result = await mapper.toCmpMeasurements(validEvent);

      expect(result[0].siteId).toBe('MAPPED-SITE-001');
      expect(result[0].cicSiteId).toBe(1001);
    });

    it('should fallback to company_code as siteId when mapping does not exist', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(validEvent);

      expect(result[0].siteId).toBe('SITE-001');
      expect(result[0].cicSiteId).toBeUndefined();
    });

    it('should set cicSiteId as undefined when not in mapping (not null or 0)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'SITE-001' }, // No cicSiteId
      });

      const result = await mapper.toCmpMeasurements(validEvent);

      expect(result[0].cicSiteId).toBeUndefined();
      expect(result[0].cicSiteId).not.toBe(null);
      expect(result[0].cicSiteId).not.toBe(0);
    });
  });

  describe('Timestamp Handling', () => {
    it('should use date_last_seen_utc for pushAt', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(validEvent);

      // Should format timestamp with timezone
      expect(result[0].pushAt).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/,
      );
    });

    it('should use same timestamp for observedAt in all measurements', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(validEvent);

      const pushAt = result[0].pushAt;
      const measurements = result[0].measurements;

      measurements.forEach((m) => {
        expect(m.observedAt).toBe(pushAt);
      });
    });
  });

  describe('Data Type Conversions', () => {
    it('should convert all gas readings to number type', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(validEvent);

      const numberFields = [
        'temperature',
        'o2',
        'pm10',
        'pm25',
        'humidity',
        'h2s',
        'co',
        'co2',
        'ch4',
        'lel',
      ];

      numberFields.forEach((field) => {
        const measurement = result[0].measurements.find(
          (m) => m.metricType === field,
        );
        if (measurement) {
          expect(measurement.dataType).toBe('number');
          expect(typeof measurement.value).toBe('number');
        }
      });
    });

    it('should convert onlineStatus to boolean type', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(validEvent);

      const online = result[0].measurements.find(
        (m) => m.metricType === 'onlineStatus',
      );
      expect(online?.dataType).toBe('boolean');
      expect(typeof online?.value).toBe('boolean');
    });
  });

  describe('Input Format Variations', () => {
    it('should handle single GasMeterEvent object', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(validEvent);

      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(1);
    });

    it('should handle array of GasMeterEvent objects', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event2: GasMeterEvent = {
        ...validEvent,
        id: 'event-002',
        sn: 'GAS-SN-002',
      };

      const result = await mapper.toCmpMeasurements([validEvent, event2]);

      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(2);
    });
  });

  describe('Edge Cases', () => {
    it('should handle event with all null readings (all fields skipped)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(eventAllNull);

      // All fields should be skipped when null (including pm10 and windSpeed)
      const pm10 = result[0].measurements.find((m) => m.metricType === 'pm10');
      const windSpeed = result[0].measurements.find(
        (m) => m.metricType === 'windSpeed',
      );
      const h2s = result[0].measurements.find((m) => m.metricType === 'h2s');

      expect(pm10).toBeUndefined();
      expect(windSpeed).toBeUndefined();
      expect(h2s).toBeUndefined();
    });

    it('should handle event with only one gas reading (others null)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const eventOneReading: GasMeterEvent = {
        ...eventAllNull,
        o2_reading: 20.9, // Only one reading
      };

      const result = await mapper.toCmpMeasurements(eventOneReading);

      const o2 = result[0].measurements.find((m) => m.metricType === 'o2');
      const pm10 = result[0].measurements.find((m) => m.metricType === 'pm10');
      const windSpeed = result[0].measurements.find(
        (m) => m.metricType === 'windSpeed',
      );

      expect(o2).toBeDefined();
      expect(o2?.value).toBe(20.9);
      expect(pm10).toBeUndefined(); // pm10 skipped when null
      expect(windSpeed).toBeUndefined(); // windSpeed skipped when null
    });

    it('should include pm10 and windSpeed when values exist in event', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const eventWithBoth: GasMeterEvent = {
        ...eventAllNull,
        pm10_reading: 35,
      };

      const result = await mapper.toCmpMeasurements(eventWithBoth);

      const pm10 = result[0].measurements.find((m) => m.metricType === 'pm10');

      // pm10 is included because event has the value
      expect(pm10).toBeDefined();
      expect(pm10?.value).toBe(35);
    });

    it('should skip unmapped fields (ch2o_reading, so2_reading)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(validEvent);

      // ch2o and so2 are not in CIC spec, should be skipped
      const ch2o = result[0].measurements.find((m) => m.metricType === 'ch2o');
      const so2 = result[0].measurements.find((m) => m.metricType === 'so2');

      expect(ch2o).toBeUndefined();
      expect(so2).toBeUndefined();
    });
  });
});
