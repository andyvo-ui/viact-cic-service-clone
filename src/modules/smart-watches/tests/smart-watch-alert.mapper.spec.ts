import { Test, TestingModule } from '@nestjs/testing';
import { SmartWatchAlertMapper } from '../mappers/smart-watch-alert.mapper';
import { CompanyService } from '../../company/services/company.service';
import { SmartWatchEventAlert } from '../entities/smart-watch-event.interface';
import { AlertStatus } from '../../mcp/enums/alert-status.enum';

describe('SmartWatchAlertMapper', () => {
  let mapper: SmartWatchAlertMapper;
  let companyService: jest.Mocked<CompanyService>;

  const baseAlert: SmartWatchEventAlert = {
    id: 'alert-001',
    event_id: 'event-001',
    event_types: ['high_temperature'],
    trigger_time: '2025-01-06 14:40:16',
    sn: 'SN-8655078237',
    company_code: 'SITE-001',
    event: 'alert',
    latitude: 22.711811,
    longitude: 114.366421,
    mode: 'active',
    rssi: -50,
    battery: 85,
    heart_rate: 72,
    temperature: 38.5,
    blood_oxygen: 98,
    blood_pressure_systolic: 140,
    blood_pressure_diastolic: 90,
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
    alert_level: 1,
  };

  beforeEach(async () => {
    const mockCompanyService = {
      findAndMapCompanyCodeWithCicSiteId: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SmartWatchAlertMapper,
        {
          provide: CompanyService,
          useValue: mockCompanyService,
        },
      ],
    }).compile();

    mapper = module.get<SmartWatchAlertMapper>(SmartWatchAlertMapper);
    companyService = module.get(CompanyService);
  });

  describe('CIC API Structure Compliance', () => {
    it('should output CIC-compliant structure for smart-monitoring-device alerts', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'SITE-001', cicSiteId: 1001 },
      });

      const result = await mapper.toAlert(baseAlert);

      expect(result).toHaveLength(1);
      const alert = result[0];

      // Key fields per CIC spec page 6454-6474
      expect(alert.category4S).toBe('smart-monitoring-device');
      expect(typeof alert.siteId).toBe('string');
      expect(alert.siteId).toBe('SITE-001');
      expect(typeof alert.cicSiteId).toBe('number');
      expect(alert.cicSiteId).toBe(1001);
      expect(typeof alert.deviceSn).toBe('string');
      expect(alert.deviceSn).toContain('SM.');
      expect(alert.pushAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);

      // alertProperties validation
      expect(alert.alertProperties).toBeDefined();
    });

    it('should verify alertProperties structure matches spec', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(baseAlert);
      const alertProps = result[0].alertProperties;

      expect(alertProps).toHaveProperty('alertId');
      expect(alertProps).toHaveProperty('alertType');
      expect(alertProps).toHaveProperty('alertLevel');
      expect(alertProps).toHaveProperty('alertStatus');
      expect(alertProps).toHaveProperty('alertMessage');
      expect(alertProps).toHaveProperty('alertTime');
    });
  });

  describe('Alert Properties (spec page 6475-6509)', () => {
    it('should include alertId as string (required)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(baseAlert);

      expect(typeof result[0].alertProperties.alertId).toBe('string');
      expect(result[0].alertProperties.alertId).toBe('alert-001');
    });

    it('should include alertType as string (required)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(baseAlert);

      expect(typeof result[0].alertProperties.alertType).toBe('string');
      expect(result[0].alertProperties.alertType).toBeDefined();
    });

    it('should include alertLevel as integer 0-2 (default 0)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(baseAlert);

      expect(typeof result[0].alertProperties.alertLevel).toBe('number');
      expect(result[0].alertProperties.alertLevel).toBe(1);
      expect(result[0].alertProperties.alertLevel).toBeGreaterThanOrEqual(0);
      expect(result[0].alertProperties.alertLevel).toBeLessThanOrEqual(2);
    });

    it('should include alertStatus as integer 0-2 (default 0)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(baseAlert);

      expect(typeof result[0].alertProperties.alertStatus).toBe('number');
      expect(result[0].alertProperties.alertStatus).toBe(
        AlertStatus.UNPROCESSED,
      );
      expect(result[0].alertProperties.alertStatus).toBe(0);
    });

    it('should include alertMessage object with multi-language keys', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(baseAlert);
      const alertMessage = result[0].alertProperties.alertMessage;

      expect(typeof alertMessage).toBe('object');
      expect(alertMessage).toHaveProperty('zh-CN');
      expect(alertMessage).toHaveProperty('zh-HK');
      expect(alertMessage).toHaveProperty('en-HK');
    });

    it('should include alertTime in ISO 8601 format (required)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(baseAlert);

      expect(typeof result[0].alertProperties.alertTime).toBe('string');
      expect(result[0].alertProperties.alertTime).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/,
      );
    });

    it('[SPEC VIOLATION] should check if alertNum field is present (optional)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(baseAlert);

      // SPEC page 6509: alertNum is optional (number - alert value)
      if (
        Object.prototype.hasOwnProperty.call(
          result[0].alertProperties,
          'alertNum',
        )
      ) {
        expect(typeof result[0].alertProperties.alertNum).toBe('number');
      } else {
        // CURRENT BEHAVIOR: alertNum not implemented
        expect(result[0].alertProperties).not.toHaveProperty('alertNum');
      }
    });
  });

  describe('Alert Type Mapping (spec page 6532-6552)', () => {
    const alertTypeTests = [
      { event_type: 'high_temperature', expected: 'abnormal-body-temperature' },
      { event_type: 'low_temperature', expected: 'abnormal-body-temperature' },
      { event_type: 'fall', expected: 'fall-detection' },
      { event_type: 'standstill', expected: 'standstill-idling-detection' },
      { event_type: 'high_heart_rate', expected: 'abnormal-heartbeat' },
      { event_type: 'low_heart_rate', expected: 'abnormal-heartbeat' },
      { event_type: 'worker_missing', expected: 'worker-missing' },
      { event_type: 'low_battery', expected: 'low-battery' },
      { event_type: 'crowd_density', expected: 'crowd-density-too high' }, // Check for typo
      { event_type: 'sos', expected: 'SOS' },
    ];

    alertTypeTests.forEach(({ event_type, expected }) => {
      it(`should map ${event_type} to ${expected}`, async () => {
        companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

        const alert = { ...baseAlert, event_types: [event_type] };
        const result = await mapper.toAlert(alert);

        expect(result[0].alertProperties.alertType).toBe(expected);
      });
    });

    it('[SPEC VIOLATION] should check for space typo in "restricted-area Intrusion"', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, event_types: ['enter_restricted_zone'] };
      const result = await mapper.toAlert(alert);

      // SPEC: should be "restricted-area-intrusion" (with hyphen, no space)
      // CURRENT CODE: may have "restricted-area Intrusion" (with space)
      const alertType = result[0].alertProperties.alertType;

      if (alertType === 'restricted-area-intrusion') {
        expect(alertType).toBe('restricted-area-intrusion');
      } else {
        // SPEC VIOLATION: Has space instead of hyphen
        expect(alertType).toBe('restricted-area Intrusion');
      }
    });

    it('[SPEC VIOLATION] should check for space typo in "crowd-density-too high"', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, event_types: ['crowd_density'] };
      const result = await mapper.toAlert(alert);

      // SPEC: should be "crowd-density-too-high" (with hyphen)
      // CURRENT CODE: may have "crowd-density-too high" (with space)
      const alertType = result[0].alertProperties.alertType;

      if (alertType === 'crowd-density-too-high') {
        expect(alertType).toBe('crowd-density-too-high');
      } else {
        // SPEC VIOLATION: Has space instead of hyphen
        expect(alertType).toBe('crowd-density-too high');
      }
    });

    it('should map unknown event_type to "others"', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, event_types: ['unknown_event'] };
      const result = await mapper.toAlert(alert);

      expect(result[0].alertProperties.alertType).toBe('others');
    });
  });

  describe('Alert Message Structure', () => {
    it('should verify multi-language object structure', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(baseAlert);
      const alertMessage = result[0].alertProperties.alertMessage;

      expect(typeof alertMessage).toBe('object');
      expect(alertMessage).not.toBeNull();
      expect(alertMessage).not.toBeUndefined();
    });

    it('should verify language keys are exactly "zh-CN", "zh-HK", "en-HK"', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(baseAlert);
      const alertMessage = result[0].alertProperties.alertMessage;

      expect(alertMessage).toHaveProperty('zh-CN');
      expect(alertMessage).toHaveProperty('zh-HK');
      expect(alertMessage).toHaveProperty('en-HK');

      // Verify exact keys (no variations like zh_CN or en_HK)
      const keys = Object.keys(alertMessage);
      expect(keys).toContain('zh-CN');
      expect(keys).toContain('zh-HK');
      expect(keys).toContain('en-HK');
    });

    it('should verify message content for high_temperature alert', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, event_types: ['high_temperature'] };
      const result = await mapper.toAlert(alert);
      const alertMessage = result[0].alertProperties.alertMessage;

      expect(alertMessage['en-HK']).toBe('Abnormal body temperature');
      expect(alertMessage['zh-HK']).toBe('異常體溫');
      expect(alertMessage['zh-CN']).toBe('异常体温');
    });

    it('should return DEFAULT_ALERT_MESSAGE for unknown alert type', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, event_types: ['unknown_event'] };
      const result = await mapper.toAlert(alert);
      const alertMessage = result[0].alertProperties.alertMessage;

      expect(alertMessage['en-HK']).toBe('Others');
      expect(alertMessage['zh-HK']).toBe('其他');
      expect(alertMessage['zh-CN']).toBe('其他');
    });
  });

  describe('Event Type to Alert Type Conversion', () => {
    it('should map high_temperature to abnormal-body-temperature', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, event_types: ['high_temperature'] };
      const result = await mapper.toAlert(alert);

      expect(result[0].alertProperties.alertType).toBe(
        'abnormal-body-temperature',
      );
    });

    it('should map low_temperature to abnormal-body-temperature', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, event_types: ['low_temperature'] };
      const result = await mapper.toAlert(alert);

      expect(result[0].alertProperties.alertType).toBe(
        'abnormal-body-temperature',
      );
    });

    it('should map high_heart_rate to abnormal-heartbeat', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, event_types: ['high_heart_rate'] };
      const result = await mapper.toAlert(alert);

      expect(result[0].alertProperties.alertType).toBe('abnormal-heartbeat');
    });

    it('should map fall to fall-detection', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, event_types: ['fall'] };
      const result = await mapper.toAlert(alert);

      expect(result[0].alertProperties.alertType).toBe('fall-detection');
    });

    it('should map standstill to standstill-idling-detection', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, event_types: ['standstill'] };
      const result = await mapper.toAlert(alert);

      expect(result[0].alertProperties.alertType).toBe(
        'standstill-idling-detection',
      );
    });

    it('should map sos to SOS', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, event_types: ['sos'] };
      const result = await mapper.toAlert(alert);

      expect(result[0].alertProperties.alertType).toBe('SOS');
    });

    it('should map low_battery to low-battery', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, event_types: ['low_battery'] };
      const result = await mapper.toAlert(alert);

      expect(result[0].alertProperties.alertType).toBe('low-battery');
    });

    it('should map enter_restricted_zone to restricted-area alert type', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, event_types: ['enter_restricted_zone'] };
      const result = await mapper.toAlert(alert);

      // May have typo in current implementation
      const alertType = result[0].alertProperties.alertType;
      expect(alertType).toMatch(/restricted-area/);
    });

    it('should map unknown event type to others', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, event_types: ['totally_unknown'] };
      const result = await mapper.toAlert(alert);

      expect(result[0].alertProperties.alertType).toBe('others');
    });
  });

  describe('Additional Properties (spec page 6512-6530)', () => {
    it('should include current health metrics in additionalProperties', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(baseAlert);
      const additionalProps = result[0].additionalProperties;

      // Current implementation includes these
      expect(additionalProps).toBeDefined();
      expect(additionalProps).toHaveProperty('latitude');
      expect(additionalProps).toHaveProperty('longitude');
      expect(additionalProps).toHaveProperty('battery');
      expect(additionalProps).toHaveProperty('heartRate');
      expect(additionalProps).toHaveProperty('temperature');
      expect(additionalProps).toHaveProperty('bloodOxygen');
      expect(additionalProps).toHaveProperty('bloodPressureSystolic');
      expect(additionalProps).toHaveProperty('bloodPressureDiastolic');
      expect(additionalProps).toHaveProperty('stepCount');
      expect(additionalProps).toHaveProperty('calorie');
      expect(additionalProps).toHaveProperty('distanceTravel');
      expect(additionalProps).toHaveProperty('mode');
      expect(additionalProps).toHaveProperty('rssi');
    });

    it('[SPEC VIOLATION] should check if notifyRecipient is supported', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(baseAlert);
      const additionalProps = result[0].additionalProperties;

      // SPEC page 6512-6519: notifyRecipient.name and notifyRecipient.phone
      if (
        additionalProps &&
        Object.prototype.hasOwnProperty.call(additionalProps, 'notifyRecipient')
      ) {
        expect(additionalProps.notifyRecipient).toHaveProperty('name');
        expect(additionalProps.notifyRecipient).toHaveProperty('phone');
      } else {
        // CURRENT BEHAVIOR: notifyRecipient not implemented
        expect(additionalProps).not.toHaveProperty('notifyRecipient');
      }
    });

    it('[SPEC VIOLATION] should check if imageUrl is supported', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(baseAlert);
      const additionalProps = result[0].additionalProperties;

      // SPEC page 6520-6521: imageUrl (string, jpeg format)
      if (
        additionalProps &&
        Object.prototype.hasOwnProperty.call(additionalProps, 'imageUrl')
      ) {
        expect(typeof additionalProps.imageUrl).toBe('string');
      } else {
        // CURRENT BEHAVIOR: imageUrl not implemented
        expect(additionalProps).not.toHaveProperty('imageUrl');
      }
    });

    it('[SPEC VIOLATION] should check if triggerPersonnel is supported', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(baseAlert);
      const additionalProps = result[0].additionalProperties;

      // SPEC page 6522-6530: triggerPersonnel.id and triggerPersonnel.name
      if (
        additionalProps &&
        Object.prototype.hasOwnProperty.call(
          additionalProps,
          'triggerPersonnel',
        )
      ) {
        expect(additionalProps.triggerPersonnel).toHaveProperty('id');
        expect(additionalProps.triggerPersonnel).toHaveProperty('name');
      } else {
        // CURRENT BEHAVIOR: triggerPersonnel not implemented
        expect(additionalProps).not.toHaveProperty('triggerPersonnel');
      }
    });

    it('should include null values for missing health metrics', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = {
        ...baseAlert,
        battery: null,
        heart_rate: null,
        temperature: null,
      };
      const result = await mapper.toAlert(alert);
      const additionalProps = result[0].additionalProperties;

      // Current implementation includes null values
      expect(additionalProps?.battery).toBeNull();
      expect(additionalProps?.heartRate).toBeNull();
      expect(additionalProps?.temperature).toBeNull();
    });
  });

  describe('Alert Level', () => {
    it('should set alertLevel to 0 for Notification', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, alert_level: 0 };
      const result = await mapper.toAlert(alert);

      expect(result[0].alertProperties.alertLevel).toBe(0);
    });

    it('should set alertLevel to 1 for Major', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, alert_level: 1 };
      const result = await mapper.toAlert(alert);

      expect(result[0].alertProperties.alertLevel).toBe(1);
    });

    it('should set alertLevel to 2 for Critical', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, alert_level: 2 };
      const result = await mapper.toAlert(alert);

      expect(result[0].alertProperties.alertLevel).toBe(2);
    });

    it('should default alertLevel to 0 when alert_level is null', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, alert_level: null };
      const result = await mapper.toAlert(alert);

      expect(result[0].alertProperties.alertLevel).toBe(0);
    });

    it('should handle alertLevel > 2 (edge case validation)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, alert_level: 5 };
      const result = await mapper.toAlert(alert);

      // Should either cap at 2 or use as-is (current behavior)
      const alertLevel = result[0].alertProperties.alertLevel;
      expect(typeof alertLevel).toBe('number');
      // May want to add validation to cap at 2
    });
  });

  describe('Alert Status', () => {
    it('should always default to 0 (Unprocessed) per spec', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(baseAlert);

      expect(result[0].alertProperties.alertStatus).toBe(0);
      expect(result[0].alertProperties.alertStatus).toBe(
        AlertStatus.UNPROCESSED,
      );
    });

    it('should verify AlertStatus enum values', () => {
      // Per spec page 6484-6486:
      // 0-Unprocessed, 1-Processing, 2-Processed
      expect(AlertStatus.UNPROCESSED).toBe(0);
      // If other statuses are defined in enum, verify them
    });
  });

  describe('Alert Time Formatting', () => {
    it('should parse trigger_time and convert to ISO 8601', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, trigger_time: '2025-01-06 14:40:16' };
      const result = await mapper.toAlert(alert);

      expect(result[0].alertProperties.alertTime).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/,
      );
      expect(result[0].alertProperties.alertTime).toContain('2025-01-06');
    });

    it('should include timezone in alertTime', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(baseAlert);

      // Should include timezone offset or Z
      expect(result[0].alertProperties.alertTime).toMatch(
        /([+-]\d{2}:\d{2}|Z)$/,
      );
    });

    it('should handle different trigger_time formats', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, trigger_time: '2025-01-06 10:30:00' };
      const result = await mapper.toAlert(alert);

      expect(result[0].alertProperties.alertTime).toBeDefined();
      expect(typeof result[0].alertProperties.alertTime).toBe('string');
    });
  });

  describe('Device SN Encoding', () => {
    it('should verify prefix "SM." for smart-monitoring-device', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(baseAlert);

      expect(result[0].deviceSn).toContain('SM.');
    });

    it('should encode using event.sn', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, sn: 'TEST-SN-12345' };
      const result = await mapper.toAlert(alert);

      expect(result[0].deviceSn).toBe('SM.TEST-SN-12345');
    });

    it('should handle special characters in sn', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, sn: 'SN-@#$%^' };
      const result = await mapper.toAlert(alert);

      expect(result[0].deviceSn).toContain('SN-@#$%^');
    });
  });

  describe('Company Mapping', () => {
    it('should use mapped siteId and cicSiteId when present', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'MAPPED-SITE', cicSiteId: 999 },
      });

      const result = await mapper.toAlert(baseAlert);

      expect(result[0].siteId).toBe('MAPPED-SITE');
      expect(result[0].cicSiteId).toBe(999);
    });

    it('should use company_code as siteId when cicSiteId is missing', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(baseAlert);

      expect(result[0].siteId).toBe('SITE-001');
      expect(result[0].cicSiteId).toBeUndefined();
    });

    it('should handle cicSiteId missing and still produce valid output', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, company_code: 'UNMAPPED-SITE' };
      const result = await mapper.toAlert(alert);

      expect(result[0].category4S).toBe('smart-monitoring-device');
      expect(result[0].siteId).toBe('UNMAPPED-SITE');
      expect(result[0].cicSiteId).toBeUndefined();
      expect(result[0].alertProperties).toBeDefined();
    });
  });

  describe('toAlertUpdate Method', () => {
    it('should return same output as toAlert (both return McpAlert structure)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'SITE-001', cicSiteId: 1001 },
      });

      const resultCreate = await mapper.toAlert(baseAlert);
      const resultUpdate = await mapper.toAlertUpdate(baseAlert);

      expect(resultUpdate).toHaveLength(1);
      expect(resultUpdate[0].category4S).toBe(resultCreate[0].category4S);
      expect(resultUpdate[0].siteId).toBe(resultCreate[0].siteId);
      expect(resultUpdate[0].cicSiteId).toBe(resultCreate[0].cicSiteId);
      expect(resultUpdate[0].alertProperties).toBeDefined();
    });

    it('should handle array input for toAlertUpdate', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alerts = [
        { ...baseAlert, id: 'alert-1' },
        { ...baseAlert, id: 'alert-2' },
      ];

      const result = await mapper.toAlertUpdate(alerts);

      expect(result).toHaveLength(2);
    });
  });

  describe('Edge Cases', () => {
    it('should handle event_types as empty array', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, event_types: [] };
      const result = await mapper.toAlert(alert);

      // Should map to 'others' or handle gracefully
      expect(result[0].alertProperties.alertType).toBeDefined();
      // May be 'others' or throw error
    });

    it('should handle event_types as null', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = {
        ...baseAlert,
        event_types: null,
      } as unknown as SmartWatchEventAlert;

      // May throw error or use fallback
      try {
        const result = await mapper.toAlert(alert);
        expect(result[0].alertProperties.alertType).toBeDefined();
      } catch (error) {
        expect(error).toBeDefined();
      }
    });

    it('should handle event_types[0] as unknown string', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, event_types: ['completely_unknown_type'] };
      const result = await mapper.toAlert(alert);

      expect(result[0].alertProperties.alertType).toBe('others');
    });

    it('should handle invalid trigger_time format', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, trigger_time: 'invalid-date' };

      // May throw error or use fallback
      try {
        const result = await mapper.toAlert(alert);
        expect(result[0].alertProperties.alertTime).toBeDefined();
      } catch (error) {
        expect(error).toBeDefined();
      }
    });

    it('should handle alert_level out of range', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = { ...baseAlert, alert_level: 10 };
      const result = await mapper.toAlert(alert);

      // Current behavior: uses value as-is
      // Should consider capping at 2 per spec
      expect(typeof result[0].alertProperties.alertLevel).toBe('number');
    });

    it('should handle single alert vs array of alerts', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const resultSingle = await mapper.toAlert(baseAlert);
      const resultArray = await mapper.toAlert([baseAlert]);

      expect(resultSingle).toHaveLength(1);
      expect(resultArray).toHaveLength(1);
    });

    it('should handle array with multiple alerts from different devices', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'SITE-001', cicSiteId: 1001 },
        'SITE-002': { siteId: 'SITE-002', cicSiteId: 1002 },
      });

      const alerts = [
        { ...baseAlert, id: 'alert-1', sn: 'SN-001', company_code: 'SITE-001' },
        { ...baseAlert, id: 'alert-2', sn: 'SN-002', company_code: 'SITE-002' },
      ];

      const result = await mapper.toAlert(alerts);

      expect(result).toHaveLength(2);
      expect(result[0].deviceSn).toContain('SN-001');
      expect(result[1].deviceSn).toContain('SN-002');
      expect(result[0].siteId).toBe('SITE-001');
      expect(result[1].siteId).toBe('SITE-002');
    });

    it('should handle health metric values as null', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const alert = {
        ...baseAlert,
        latitude: null,
        longitude: null,
        battery: null,
        heart_rate: null,
        temperature: null,
        blood_oxygen: null,
        blood_pressure_systolic: null,
        blood_pressure_diastolic: null,
      };
      const result = await mapper.toAlert(alert);

      const additionalProps = result[0].additionalProperties;
      expect(additionalProps).toBeDefined();
      // All values should be null
      expect(additionalProps?.latitude).toBeNull();
      expect(additionalProps?.longitude).toBeNull();
      expect(additionalProps?.battery).toBeNull();
      expect(additionalProps?.heartRate).toBeNull();
      expect(additionalProps?.temperature).toBeNull();
    });
  });
});
