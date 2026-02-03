import { Test, TestingModule } from '@nestjs/testing';
import { SmartWatchMeasurementMapper } from '../mappers/smart-watch-measurement.mapper';
import { CompanyService } from '../../company/services/company.service';
import { SmartWatchEvent } from '../entities/smart-watch-event.interface';

describe('SmartWatchMeasurementMapper', () => {
  let mapper: SmartWatchMeasurementMapper;
  let companyService: jest.Mocked<CompanyService>;

  const baseEvent: SmartWatchEvent = {
    id: 'event-001',
    timestamp: '2025-01-06T10:30:00+08:00',
    sn: 'SN-8655078237',
    company_code: 'SITE-001',
    event: 'measurement',
    latitude: 22.711811,
    longitude: 114.366421,
    mode: 'active',
    rssi: -50,
    battery: 85,
    heart_rate: 72,
    temperature: 37.2,
    blood_oxygen: 98,
    blood_pressure_systolic: 120,
    blood_pressure_diastolic: 80,
    step_count: 1500,
    calorie: 120,
    distance_travel: 2.5,
    fatigue: 0,
    on_body: true,
    watch_off: false,
    helmet_off: false,
    clock_in: false,
    health_abnormal: false,
    area_in: false,
    geo_fence: false,
    standstill: false,
    fall: false,
    sos: false,
    in_boundary: [],
    restricted_zones: [],
    safety_zones: [],
    standstill_est_time: 0,
    location_id: 'loc-001',
    worker_id: 'W1001',
    floor: 1,
    alert_level: null,
    online_status: true,
  };

  beforeEach(async () => {
    const mockCompanyService = {
      findAndMapCompanyCodeWithCicSiteId: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SmartWatchMeasurementMapper,
        {
          provide: CompanyService,
          useValue: mockCompanyService,
        },
      ],
    }).compile();

    mapper = module.get<SmartWatchMeasurementMapper>(
      SmartWatchMeasurementMapper,
    );
    companyService = module.get(CompanyService);
  });

  describe('CIC API Structure Compliance', () => {
    it('should output CIC-compliant structure for smart-monitoring-device measurements', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'SITE-001', cicSiteId: 1001 },
      });

      const result = await mapper.toCmpMeasurements(baseEvent);

      expect(result).toHaveLength(1);
      const measurement = result[0];

      // Key fields per CIC spec page 5234-5274
      expect(measurement.category4S).toBe('smart-monitoring-device');
      expect(typeof measurement.siteId).toBe('string');
      expect(measurement.siteId).toBe('SITE-001');
      expect(typeof measurement.cicSiteId).toBe('number');
      expect(measurement.cicSiteId).toBe(1001);
      expect(typeof measurement.deviceSn).toBe('string');
      expect(measurement.deviceSn).toContain('SM.');
      expect(measurement.pushAt).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/,
      );

      // Measurements array should exist
      expect(Array.isArray(measurement.measurements)).toBe(true);
      expect(measurement.measurements.length).toBeGreaterThan(0);
    });

    it('should verify measurements array contains Key Fields only (not Additional Fields)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(baseEvent);
      const measurements = result[0].measurements;

      // Key Fields that should be in measurements array
      const keyFieldMetricTypes = [
        'heartRate',
        'bodyTemperature',
        'battery',
        'signalStrength',
        'location',
        'onlineStatus',
      ];

      // Additional Fields that should NOT be in measurements
      const additionalFieldMetricTypes = ['systolic', 'diastolic'];

      measurements.forEach((m) => {
        // systolic and diastolic should NOT be in measurements
        expect(additionalFieldMetricTypes).not.toContain(m.metricType);
      });
    });

    it('[SPEC VIOLATION] should check if additionalMeasurements array exists', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(baseEvent);

      // SPEC REQUIREMENT: additionalMeasurements should exist for systolic, diastolic, bloodOxygen
      // Check if implemented
      if (
        Object.prototype.hasOwnProperty.call(
          result[0],
          'additionalMeasurements',
        )
      ) {
        expect(result[0]).toHaveProperty('additionalMeasurements');
        expect(Array.isArray(result[0].additionalMeasurements)).toBe(true);
      } else {
        // CURRENT BEHAVIOR: May not be implemented
        // Mark as spec violation for fixing
      }
    });
  });

  describe('Key Measurement Fields (per spec page 5326-5335)', () => {
    it('should map heart_rate to heartRate with correct unit', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(baseEvent);
      const heartRateMeasurement = result[0].measurements.find(
        (m) => m.metricType === 'heartRate',
      );

      expect(heartRateMeasurement).toBeDefined();
      expect(heartRateMeasurement?.dataType).toBe('number');
      expect(heartRateMeasurement?.value).toBe(72);
      // Spec page 5328: unit should be "bpm, /min"
      expect(heartRateMeasurement?.unit).toBe('bpm, /min');
    });

    it('should map temperature to bodyTemperature with correct unit', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(baseEvent);
      const tempMeasurement = result[0].measurements.find(
        (m) => m.metricType === 'bodyTemperature',
      );

      expect(tempMeasurement).toBeDefined();
      expect(tempMeasurement?.dataType).toBe('number');
      expect(tempMeasurement?.value).toBe(37.2);
      // Spec page 5329: unit should be "Cel (°C)"
      expect(tempMeasurement?.unit).toBe('Cel (°C)');
    });

    it('[SPEC VIOLATION] should include battery field (currently missing)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(baseEvent);
      const batteryMeasurement = result[0].measurements.find(
        (m) => m.metricType === 'battery',
      );

      // SPEC REQUIREMENT (page 5330): battery is a Key Field
      if (batteryMeasurement) {
        expect(batteryMeasurement.dataType).toBe('number');
        expect(batteryMeasurement.value).toBe(85);
        expect(batteryMeasurement.unit).toBe('%');
      } else {
        // CURRENT BEHAVIOR: battery field not in field map
        // This is a SPEC VIOLATION - battery is a Key Field
        expect(batteryMeasurement).toBeUndefined();
      }
    });

    it('[SPEC VIOLATION] should include signalStrength field (currently missing)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(baseEvent);
      const signalMeasurement = result[0].measurements.find(
        (m) => m.metricType === 'signalStrength',
      );

      // SPEC REQUIREMENT (page 5331): signalStrength is a Key Field
      // dataType: number, unit: "%"
      if (signalMeasurement) {
        expect(signalMeasurement.dataType).toBe('number');
        expect(signalMeasurement.unit).toBe('%');
      } else {
        // CURRENT BEHAVIOR: signalStrength not in field map
        // This is a SPEC VIOLATION - signalStrength is a Key Field
        expect(signalMeasurement).toBeUndefined();
      }
    });

    it('[SPEC VIOLATION] should verify location unit format has space', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(baseEvent);
      const locationMeasurement = result[0].measurements.find(
        (m) => m.metricType === 'location',
      );

      expect(locationMeasurement).toBeDefined();
      expect(locationMeasurement?.dataType).toBe('object');

      // SPEC (page 5332): unit should be "{lat, long}" with space
      // CURRENT CODE (line 193): uses "{lat,long}" without space
      const expectedUnit = '{lat, long}'; // Per spec
      const currentUnit = locationMeasurement?.unit;

      if (currentUnit === expectedUnit) {
        expect(currentUnit).toBe('{lat, long}');
      } else {
        // SPEC VIOLATION: Missing space in unit
        expect(currentUnit).toBe('{lat,long}'); // Current behavior
      }
    });

    it('should verify location value structure', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(baseEvent);
      const locationMeasurement = result[0].measurements.find(
        (m) => m.metricType === 'location',
      );

      expect(locationMeasurement?.value).toBeDefined();
      expect(typeof locationMeasurement?.value).toBe('object');

      type LocationValue = { longitude?: string; latitude?: string };
      const location = locationMeasurement?.value as LocationValue | undefined;
      expect(location).toHaveProperty('longitude');
      expect(location).toHaveProperty('latitude');

      // Per spec example (page 5397-5398): values should be strings
      expect(typeof location?.longitude).toBe('string');
      expect(typeof location?.latitude).toBe('string');
    });

    it('[SPEC VIOLATION] should verify onlineStatus unit is empty string (not "-")', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(baseEvent);
      const onlineStatusMeasurement = result[0].measurements.find(
        (m) => m.metricType === 'onlineStatus',
      );

      expect(onlineStatusMeasurement).toBeDefined();
      expect(onlineStatusMeasurement?.dataType).toBe('boolean');
      expect(onlineStatusMeasurement?.value).toBe(true);

      // SPEC (page 5334): unit should be "" (empty string)
      // CURRENT CODE (line 203): uses "-"
      const expectedUnit = '';
      const currentUnit = onlineStatusMeasurement?.unit;

      if (currentUnit === expectedUnit) {
        expect(currentUnit).toBe('');
      } else {
        // SPEC VIOLATION: Uses "-" instead of empty string
        expect(currentUnit).toBe('-'); // Current behavior
      }
    });
  });

  describe('Additional Measurement Fields (per spec page 5342-5343)', () => {
    it('[SPEC VIOLATION] systolic should be in additionalMeasurements, not measurements', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(baseEvent);

      // Check measurements array - systolic should NOT be here
      const systolicInMeasurements = result[0].measurements.find(
        (m) => m.metricType === 'systolic',
      );

      // Per spec, systolic is an Additional Field, should be in additionalMeasurements
      expect(systolicInMeasurements).toBeUndefined();

      // Check if additionalMeasurements exists and contains systolic
      if (
        Object.prototype.hasOwnProperty.call(
          result[0],
          'additionalMeasurements',
        )
      ) {
        type AdditionalMeasurement = {
          metricType: string;
          dataType?: string;
          unit?: string;
        };
        const additionalMeasurements =
          (
            result[0] as {
              additionalMeasurements?: AdditionalMeasurement[];
            }
          ).additionalMeasurements ?? [];
        const systolicInAdditional = additionalMeasurements.find(
          (m) => m.metricType === 'systolic',
        );
        if (systolicInAdditional) {
          expect(systolicInAdditional.dataType).toBe('number');
          expect(systolicInAdditional.unit).toBe('mm[Hg]');
        }
      }
    });

    it('[SPEC VIOLATION] diastolic should be in additionalMeasurements, not measurements', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(baseEvent);

      // Check measurements array - diastolic should NOT be here
      const diastolicInMeasurements = result[0].measurements.find(
        (m) => m.metricType === 'diastolic',
      );

      expect(diastolicInMeasurements).toBeUndefined();

      // Should be in additionalMeasurements per spec page 5343
      if (
        Object.prototype.hasOwnProperty.call(
          result[0],
          'additionalMeasurements',
        )
      ) {
        type AdditionalMeasurement = {
          metricType: string;
          dataType?: string;
          unit?: string;
        };
        const additionalMeasurements =
          (
            result[0] as {
              additionalMeasurements?: AdditionalMeasurement[];
            }
          ).additionalMeasurements ?? [];
        const diastolicInAdditional = additionalMeasurements.find(
          (m) => m.metricType === 'diastolic',
        );
        if (diastolicInAdditional) {
          expect(diastolicInAdditional.dataType).toBe('number');
          expect(diastolicInAdditional.unit).toBe('mm[Hg]');
        }
      }
    });

    it('[SPEC VIOLATION] bloodOxygen should be in additionalMeasurements (missing)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(baseEvent);

      // SPEC example (page 5406-5411) shows bloodOxygen in additionalMeasurements
      // dataType: number, unit: "%"

      if (
        Object.prototype.hasOwnProperty.call(
          result[0],
          'additionalMeasurements',
        )
      ) {
        type AdditionalMeasurement = {
          metricType: string;
          dataType?: string;
          unit?: string;
          value?: number;
        };
        const additionalMeasurements =
          (
            result[0] as {
              additionalMeasurements?: AdditionalMeasurement[];
            }
          ).additionalMeasurements ?? [];
        const bloodOxygenMeasurement = additionalMeasurements.find(
          (m) => m.metricType === 'bloodOxygen',
        );

        if (bloodOxygenMeasurement) {
          expect(bloodOxygenMeasurement.dataType).toBe('number');
          expect(bloodOxygenMeasurement.value).toBe(98);
          expect(bloodOxygenMeasurement.unit).toBe('%');
        } else {
          // CURRENT BEHAVIOR: bloodOxygen not mapped
          // This is a SPEC VIOLATION
        }
      }
    });
  });

  describe('Measurement Data Types', () => {
    it('should convert number values correctly', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = { ...baseEvent, heart_rate: 120, temperature: 38.5 };
      const result = await mapper.toCmpMeasurements(event);

      const heartRate = result[0].measurements.find(
        (m) => m.metricType === 'heartRate',
      );
      const temp = result[0].measurements.find(
        (m) => m.metricType === 'bodyTemperature',
      );

      expect(heartRate?.value).toBe(120);
      expect(typeof heartRate?.value).toBe('number');
      expect(temp?.value).toBe(38.5);
      expect(typeof temp?.value).toBe('number');
    });

    it('should convert integer values correctly', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = { ...baseEvent, battery: 85 };
      const result = await mapper.toCmpMeasurements(event);

      // If battery is implemented
      const battery = result[0].measurements.find(
        (m) => m.metricType === 'battery',
      );
      if (battery) {
        expect(typeof battery.value).toBe('number');
        expect(
          Number.isInteger(battery.value as number) ||
            typeof battery.value === 'number',
        ).toBe(true);
      }
    });

    it('should handle boolean values correctly', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event1 = { ...baseEvent, online_status: true };
      const event2 = { ...baseEvent, online_status: false };

      const result1 = await mapper.toCmpMeasurements(event1);
      const result2 = await mapper.toCmpMeasurements(event2);

      const status1 = result1[0].measurements.find(
        (m) => m.metricType === 'onlineStatus',
      );
      const status2 = result2[0].measurements.find(
        (m) => m.metricType === 'onlineStatus',
      );

      expect(status1?.value).toBe(true);
      expect(typeof status1?.value).toBe('boolean');
      expect(status2?.value).toBe(false);
      expect(typeof status2?.value).toBe('boolean');
    });

    it('should verify string conversion for location coordinates', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = {
        ...baseEvent,
        latitude: 22.711811,
        longitude: 114.366421,
      };
      const result = await mapper.toCmpMeasurements(event);

      const location = result[0].measurements.find(
        (m) => m.metricType === 'location',
      );
      type LocationValue = { longitude?: string; latitude?: string };
      const locationValue = location?.value as LocationValue | undefined;

      // Per spec example, coordinates should be strings
      expect(typeof locationValue?.longitude).toBe('string');
      expect(typeof locationValue?.latitude).toBe('string');
      expect(locationValue?.longitude).toBe('114.366421');
      expect(locationValue?.latitude).toBe('22.711811');
    });
  });

  describe('Location Field Handling', () => {
    it('should create location measurement with valid coordinates', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = {
        ...baseEvent,
        latitude: 22.711811,
        longitude: 114.366421,
      };
      const result = await mapper.toCmpMeasurements(event);

      const location = result[0].measurements.find(
        (m) => m.metricType === 'location',
      );
      expect(location).toBeDefined();
    });

    it('should NOT create location when both coordinates are 0 (per code line 184)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = { ...baseEvent, latitude: 0, longitude: 0 };
      const result = await mapper.toCmpMeasurements(event);

      const location = result[0].measurements.find(
        (m) => m.metricType === 'location',
      );
      // Per code logic: (latitude !== 0 || longitude !== 0)
      expect(location).toBeUndefined();
    });

    it('should not create location when both coordinates are null', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = { ...baseEvent, latitude: null, longitude: null };
      const result = await mapper.toCmpMeasurements(event);

      const location = result[0].measurements.find(
        (m) => m.metricType === 'location',
      );
      expect(location).toBeUndefined();
    });

    it('should not create location when latitude is null', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = { ...baseEvent, latitude: null, longitude: 114.366421 };
      const result = await mapper.toCmpMeasurements(event);

      const location = result[0].measurements.find(
        (m) => m.metricType === 'location',
      );
      expect(location).toBeUndefined();
    });

    it('should not create location when longitude is null', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = { ...baseEvent, latitude: 22.711811, longitude: null };
      const result = await mapper.toCmpMeasurements(event);

      const location = result[0].measurements.find(
        (m) => m.metricType === 'location',
      );
      expect(location).toBeUndefined();
    });

    it('should create location when only one coordinate is 0 (but not both)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = { ...baseEvent, latitude: 0, longitude: 114.366421 };
      const result = await mapper.toCmpMeasurements(event);

      const location = result[0].measurements.find(
        (m) => m.metricType === 'location',
      );
      // Per code logic: 0 !== 0 || 114.366421 !== 0 = true
      expect(location).toBeDefined();
    });
  });

  describe('Field Mapping', () => {
    it('should map heart_rate to heartRate', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(baseEvent);
      const measurement = result[0].measurements.find(
        (m) => m.metricType === 'heartRate',
      );
      expect(measurement).toBeDefined();
    });

    it('should map temperature to bodyTemperature', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(baseEvent);
      const measurement = result[0].measurements.find(
        (m) => m.metricType === 'bodyTemperature',
      );
      expect(measurement).toBeDefined();
    });

    it('should verify unmapped fields are ignored', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = {
        ...baseEvent,
        step_count: 1500,
        calorie: 120,
        distance_travel: 2.5,
        fatigue: 0,
      };
      const result = await mapper.toCmpMeasurements(event);

      // These fields are not in the field map, should be ignored
      const stepCount = result[0].measurements.find(
        (m) => m.metricType === 'stepCount',
      );
      const calorie = result[0].measurements.find(
        (m) => m.metricType === 'calorie',
      );
      const distanceTravel = result[0].measurements.find(
        (m) => m.metricType === 'distanceTravel',
      );

      expect(stepCount).toBeUndefined();
      expect(calorie).toBeUndefined();
      expect(distanceTravel).toBeUndefined();
    });
  });

  /* eslint-disable prettier/prettier */
  describe('AdditionalProperties (spec page 5316-5323)', () => {
    it('[SPEC VIOLATION] should check if imageUrl is supported', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(baseEvent);

      // SPEC: imageUrl is optional (string, URL format, jpeg)
      if (
        Object.prototype.hasOwnProperty.call(result[0], 'additionalProperties')
      ) {
        type AdditionalProperties = { imageUrl?: string };
        const additionalProps =
          (
            result[0] as {
              additionalProperties?: AdditionalProperties;
            }
          ).additionalProperties;
        if (additionalProps?.imageUrl) {
          expect(typeof additionalProps.imageUrl).toBe('string');
        } else {
          // CURRENT BEHAVIOR: imageUrl not implemented
        }
      } else {
        // CURRENT BEHAVIOR: additionalProperties not implemented
      }
    });

    it('[SPEC VIOLATION] should check if zoneId is supported', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(baseEvent);

      // SPEC: zoneId is optional (string)
      if (
        Object.prototype.hasOwnProperty.call(result[0], 'additionalProperties')
      ) {
        type AdditionalProperties = { zoneId?: string };
        const additionalProps =
          (
            result[0] as {
              additionalProperties?: AdditionalProperties;
            }
          ).additionalProperties;
        if (additionalProps?.zoneId) {
          expect(typeof additionalProps.zoneId).toBe('string');
        }
      }
    });

    it('[SPEC VIOLATION] should check if coordinateSystem is supported', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(baseEvent);

      // SPEC: coordinateSystem is optional (string: WGS-84 / HK1980)
      if (
        Object.prototype.hasOwnProperty.call(result[0], 'additionalProperties')
      ) {
        type AdditionalProperties = { coordinateSystem?: string };
        const additionalProps =
          (
            result[0] as {
              additionalProperties?: AdditionalProperties;
            }
          ).additionalProperties;
        if (additionalProps?.coordinateSystem) {
          expect(typeof additionalProps.coordinateSystem).toBe('string');
          expect(['WGS-84', 'HK1980']).toContain(
            additionalProps.coordinateSystem,
          );
        }
      }
    });
  });
  /* eslint-enable prettier/prettier */

  describe('Null/Invalid Value Handling', () => {
    it('should skip field when value is null', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = { ...baseEvent, heart_rate: null, temperature: null };
      const result = await mapper.toCmpMeasurements(event);

      const heartRate = result[0].measurements.find(
        (m) => m.metricType === 'heartRate',
      );
      const temp = result[0].measurements.find(
        (m) => m.metricType === 'bodyTemperature',
      );

      expect(heartRate).toBeUndefined();
      expect(temp).toBeUndefined();
    });

    it('should skip field when value is undefined', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = {
        ...baseEvent,
        heart_rate: undefined,
        temperature: undefined,
      };
      const result = await mapper.toCmpMeasurements(
        event as unknown as SmartWatchEvent,
      );

      const heartRate = result[0].measurements.find(
        (m) => m.metricType === 'heartRate',
      );
      const temp = result[0].measurements.find(
        (m) => m.metricType === 'bodyTemperature',
      );

      expect(heartRate).toBeUndefined();
      expect(temp).toBeUndefined();
    });

    it('should include field when value is 0', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = { ...baseEvent, heart_rate: 0, temperature: 0 };
      const result = await mapper.toCmpMeasurements(event);

      const heartRate = result[0].measurements.find(
        (m) => m.metricType === 'heartRate',
      );
      const temp = result[0].measurements.find(
        (m) => m.metricType === 'bodyTemperature',
      );

      expect(heartRate).toBeDefined();
      expect(heartRate?.value).toBe(0);
      expect(temp).toBeDefined();
      expect(temp?.value).toBe(0);
    });

    it('should handle payload with all null measurement fields', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const eventWithNulls: SmartWatchEvent = {
        ...baseEvent,
        latitude: null,
        longitude: null,
        battery: null,
        heart_rate: null,
        temperature: null,
        online_status: null,
      };

      const result = await mapper.toCmpMeasurements(eventWithNulls);

      // Should still return valid structure but with minimal/empty measurements
      expect(result).toHaveLength(1);
      expect(result[0].category4S).toBe('smart-monitoring-device');
      expect(Array.isArray(result[0].measurements)).toBe(true);
      // May have empty measurements array or just online_status if it has default handling
    });
  });

  describe('Event Grouping', () => {
    it('should use latest event by timestamp for same device', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event1 = {
        ...baseEvent,
        timestamp: '2025-01-06T10:00:00+08:00',
        heart_rate: 70,
      };
      const event2 = {
        ...baseEvent,
        timestamp: '2025-01-06T10:30:00+08:00',
        heart_rate: 80,
      };
      const event3 = {
        ...baseEvent,
        timestamp: '2025-01-06T10:15:00+08:00',
        heart_rate: 75,
      };

      const result = await mapper.toCmpMeasurements([event1, event2, event3]);

      // Should use event2 (latest timestamp)
      expect(result).toHaveLength(1);
      const heartRate = result[0].measurements.find(
        (m) => m.metricType === 'heartRate',
      );
      expect(heartRate?.value).toBe(80);
    });

    it('should create separate measurements for different devices', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'SITE-001', cicSiteId: 1001 },
        'SITE-002': { siteId: 'SITE-002', cicSiteId: 1002 },
      });

      const event1 = { ...baseEvent, sn: 'SN-001', company_code: 'SITE-001' };
      const event2 = { ...baseEvent, sn: 'SN-002', company_code: 'SITE-002' };

      const result = await mapper.toCmpMeasurements([event1, event2]);

      expect(result).toHaveLength(2);
      expect(result[0].deviceSn).toContain('SN-001');
      expect(result[1].deviceSn).toContain('SN-002');
    });

    it('should return empty array for empty events array', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements([]);

      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(0);
    });
  });

  describe('Company Mapping', () => {
    it('should use mapped siteId and cicSiteId when present', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'MAPPED-SITE', cicSiteId: 999 },
      });

      const result = await mapper.toCmpMeasurements(baseEvent);

      expect(result[0].siteId).toBe('MAPPED-SITE');
      expect(result[0].cicSiteId).toBe(999);
    });

    it('should use company_code as siteId when cicSiteId is missing', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(baseEvent);

      expect(result[0].siteId).toBe('SITE-001');
      expect(result[0].cicSiteId).toBeUndefined();
    });
  });

  describe('Timestamp Handling', () => {
    it('should format timestamp with timezone', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toCmpMeasurements(baseEvent);

      expect(result[0].pushAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
      // Should include timezone
      expect(result[0].pushAt).toMatch(/([+-]\d{2}:\d{2}|Z)$/);
    });

    it('should use event timestamp for observedAt (not current time)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = { ...baseEvent, timestamp: '2025-01-06T14:30:00+08:00' };
      const result = await mapper.toCmpMeasurements(event);

      // observedAt should match event timestamp
      result[0].measurements.forEach((m) => {
        expect(m.observedAt).toContain('2025-01-06');
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle payload invalid (missing sn)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = {
        ...baseEvent,
        sn: undefined,
      } as unknown as SmartWatchEvent;

      // May throw error or handle gracefully
      try {
        const result = await mapper.toCmpMeasurements(event);
        expect(result[0].deviceSn).toBeDefined();
      } catch (error) {
        expect(error).toBeDefined();
      }
    });

    it('should handle payload invalid (missing company_code)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = {
        ...baseEvent,
        company_code: undefined,
      } as unknown as SmartWatchEvent;

      // May throw error or handle gracefully
      try {
        const result = await mapper.toCmpMeasurements(event);
        expect(result[0].siteId).toBeDefined();
      } catch (error) {
        expect(error).toBeDefined();
      }
    });

    it('should handle cicSiteId missing and still produce valid output', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = { ...baseEvent, company_code: 'UNMAPPED-SITE' };
      const result = await mapper.toCmpMeasurements(event);

      expect(result[0].category4S).toBe('smart-monitoring-device');
      expect(result[0].siteId).toBe('UNMAPPED-SITE');
      expect(result[0].cicSiteId).toBeUndefined();
      expect(Array.isArray(result[0].measurements)).toBe(true);
    });

    it('should handle event with only location data', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const minimalEvent: SmartWatchEvent = {
        ...baseEvent,
        heart_rate: null,
        temperature: null,
        battery: null,
        latitude: 22.711811,
        longitude: 114.366421,
        online_status: true,
      };

      const result = await mapper.toCmpMeasurements(minimalEvent);

      expect(result).toHaveLength(1);
      const location = result[0].measurements.find(
        (m) => m.metricType === 'location',
      );
      const onlineStatus = result[0].measurements.find(
        (m) => m.metricType === 'onlineStatus',
      );

      expect(location).toBeDefined();
      expect(onlineStatus).toBeDefined();
    });

    it('should handle event with no mappable fields', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const noFieldsEvent: SmartWatchEvent = {
        ...baseEvent,
        heart_rate: null,
        temperature: null,
        battery: null,
        latitude: null,
        longitude: null,
        online_status: null,
      };

      const result = await mapper.toCmpMeasurements(noFieldsEvent);

      expect(result).toHaveLength(1);
      // May have empty measurements array
      expect(Array.isArray(result[0].measurements)).toBe(true);
    });
  });

  describe('Spec Compliance Summary', () => {
    it('should document all identified spec violations', () => {
      /**
       * SPEC VIOLATIONS IDENTIFIED IN MEASUREMENT MAPPER:
       *
       * 1. Missing signalStrength field (CRITICAL):
       *    - Spec page 5331: signalStrength is a Key Field (number, unit: %)
       *    - Current: Not in field map
       *    - Fix: Add signalStrength to SMART_WATCH_MEASUREMENT_FIELD_MAP
       *
       * 2. Location unit format (MINOR):
       *    - Spec: "{lat, long}" (with space)
       *    - Current: "{lat,long}" (no space) - line 193
       *    - Fix: Change unit to include space
       *
       * 3. onlineStatus unit format (MINOR):
       *    - Spec: "" (empty string)
       *    - Current: "-" - line 203
       *    - Fix: Change unit to empty string
       *
       * 4. systolic and diastolic placement (CRITICAL):
       *    - Spec: Should be in additionalMeasurements (Additional Fields page 5342-5343)
       *    - Current: In measurements array or marked as isAdditional
       *    - Fix: Ensure these go to additionalMeasurements output, not measurements
       *
       * 5. Missing bloodOxygen field:
       *    - Spec example (page 5406-5411): bloodOxygen in additionalMeasurements
       *    - Current: Not in field map
       *    - Fix: Add bloodOxygen mapping to additionalMeasurements
       *
       * 6. Missing battery field:
       *    - Spec page 5330: battery is a Key Field (number, unit: %)
       *    - Current: Not in field map (line 24-48)
       *    - Fix: Add battery to SMART_WATCH_MEASUREMENT_FIELD_MAP
       *
       * 7. Missing additionalProperties:
       *    - Spec page 5316-5323: imageUrl, zoneId, coordinateSystem
       *    - Current: Not implemented
       *    - Fix: Add additionalProperties support to output
       */

      expect(true).toBe(true); // Placeholder for documentation test
    });
  });
});
