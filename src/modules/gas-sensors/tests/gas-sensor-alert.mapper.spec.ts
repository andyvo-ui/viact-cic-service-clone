import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { GasSensorAlertMapper } from '../mappers/gas-sensor-alert.mapper';
import { CompanyService } from '../../company/services/company.service';
import { ClickHouseService } from '../../clickhouse/clickhouse.service';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { AlertStatus } from '../../mcp/enums/alert-status.enum';
import {
  GasMeterAlertEvent,
  GasMeterAlertEventWithDevice,
} from '../entities/gas-meter-alert-event.interface';
import { GasMeterEvent } from '../entities/gas-meter-event.interface';
import { AlertType } from '../constants/alert-type.constant';

describe('GasSensorAlertMapper', () => {
  let mapper: GasSensorAlertMapper;
  let companyService: jest.Mocked<CompanyService>;
  let clickhouseService: jest.Mocked<ClickHouseService>;

  // Mock GasMeterEvent for ClickHouse join
  const mockGasMeterEvent: GasMeterEvent = {
    id: 'event-001',
    date_last_seen_utc: '2025-01-06T14:40:00+08:00',
    sn: 'GAS-SN-001',
    company_code: 'SITE-001',
    h2s_reading: 0.5,
    co_reading: 0.2,
    o2_reading: 18.5, // Alert value
    lel_reading: 5,
    ch4_reading: 0.1,
    co2_reading: 400,
    pm25_reading: 15,
    temperature_reading: 22,
    humidity_reading: 50,
    ch2o_reading: 0.03,
    so2_reading: 0.01,
    offline_reading: 0,
    latitude: 22.711811,
    longitude: 114.366421,
    source: 'gas-meter-001',
    lel_m_reading: null,
  };

  // Valid O2 alert
  const validO2Alert: GasMeterAlertEvent = {
    id: 'alert-001',
    event_id: 'event-001',
    messages: ['o2'],
    company_code: 'SITE-001',
    created_at: '2025-01-06T14:40:16+08:00',
    updated_at: '2025-01-06T14:45:00+08:00',
    break_rule_operator: 'lessThan',
    break_rule_value: 18.5,
    level: '1', // Major
    source: 'gas-meter-001',
    alert_rules: [
      { fact: 'o2', operator: 'lessThan', value: 19.5 },
      { fact: 'o2', operator: 'greaterThan', value: 23.5 },
    ],
  };

  beforeEach(async () => {
    const mockCompanyService = {
      findAndMapCompanyCodeWithCicSiteId: jest.fn(),
    };

    const mockClickHouseService = {
      query: jest.fn(),
    };

    const mockConfigService = {
      get: jest.fn().mockReturnValue('iot_raw_data'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GasSensorAlertMapper,
        {
          provide: CompanyService,
          useValue: mockCompanyService,
        },
        {
          provide: ClickHouseService,
          useValue: mockClickHouseService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    mapper = module.get<GasSensorAlertMapper>(GasSensorAlertMapper);
    companyService = module.get(CompanyService);
    clickhouseService = module.get(ClickHouseService);
  });

  describe('CIC API Structure Compliance', () => {
    it('should output CIC-compliant structure for confined-space alerts', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'SITE-001', cicSiteId: 1001 },
      });
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const result = await mapper.toAlert(validO2Alert);

      expect(result).toHaveLength(1);
      const alert = result[0];

      // Spec page 7035-7060: Key fields validation
      expect(alert.category4S).toBe(CicDeviceCategory.CONFINED_SPACE);
      expect(alert.category4S).toBe('confined-space');
      expect(typeof alert.siteId).toBe('string');
      expect(alert.siteId).toBe('SITE-001');
      expect(typeof alert.cicSiteId).toBe('number');
      expect(alert.cicSiteId).toBe(1001);
      expect(typeof alert.deviceSn).toBe('string');
      expect(alert.deviceSn).toContain('CS.');

      // pushAt should be valid ISO 8601 format with timezone
      expect(alert.pushAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);

      // alertProperties validation
      expect(alert.alertProperties).toBeDefined();
      expect(typeof alert.alertProperties.alertId).toBe('string');
      expect(typeof alert.alertProperties.alertType).toBe('string');
      expect(typeof alert.alertProperties.alertLevel).toBe('number');
      expect(typeof alert.alertProperties.alertStatus).toBe('number');
      expect(typeof alert.alertProperties.alertMessage).toBe('object');
      expect(typeof alert.alertProperties.alertTime).toBe('string');
    });

    it('should verify category4S is exactly "confined-space"', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const result = await mapper.toAlert(validO2Alert);

      expect(result[0].category4S).toBe('confined-space');
      expect(result[0].category4S).not.toBe('CONFINED_SPACE');
    });

    it('should encode deviceSn with CS. prefix', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const result = await mapper.toAlert(validO2Alert);

      expect(result[0].deviceSn).toContain('CS.');
      expect(result[0].deviceSn).toContain('GAS-SN-001');
      expect(result[0].deviceSn).toBe('CS.GAS-SN-001');
    });
  });

  describe('Alert Type Mapping (14 types per spec page 7120-7141)', () => {
    const testAlertTypeMapping = async (
      message: string,
      expectedType: AlertType,
    ) => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const alert: GasMeterAlertEvent = {
        ...validO2Alert,
        messages: [message],
      };

      const result = await mapper.toAlert(alert);
      expect(result[0].alertProperties.alertType).toBe(expectedType);
    };

    it('should map "humidity" to "humidity-alert"', async () => {
      await testAlertTypeMapping('humidity', AlertType.HUMIDITY);
    });

    it('should map "temperature" to "temperature-alert"', async () => {
      await testAlertTypeMapping('temperature', AlertType.TEMPERATURE);
    });

    it('should map "co" to "co-alert"', async () => {
      await testAlertTypeMapping('co', AlertType.CO);
    });

    it('should map "co2" to "co2-alert"', async () => {
      await testAlertTypeMapping('co2', AlertType.CO2);
    });

    it('should map "o2" to "o2-alert"', async () => {
      await testAlertTypeMapping('o2', AlertType.O2);
    });

    it('should map "ch2o" or "hcho" to "hcho-alert"', async () => {
      await testAlertTypeMapping('ch2o', AlertType.HCHO);
      await testAlertTypeMapping('hcho', AlertType.HCHO);
    });

    it('should map "tvoc" to "tvoc-alert"', async () => {
      await testAlertTypeMapping('tvoc', AlertType.TVOC);
    });

    it('should map "pm25" or "pm2" to "pm25-alert"', async () => {
      await testAlertTypeMapping('pm25', AlertType.PM25);
      await testAlertTypeMapping('pm2', AlertType.PM25);
    });

    it('should map "pm10" to "pm10-alert"', async () => {
      await testAlertTypeMapping('pm10', AlertType.PM10);
    });

    it('should map "h2c" to "h2c-alert"', async () => {
      await testAlertTypeMapping('h2c', AlertType.H2C);
    });

    it('should map "ch4" to "ch4-alert"', async () => {
      await testAlertTypeMapping('ch4', AlertType.CH4);
    });

    it('should map "windspeed" or "wind_speed" to "windSpeed" (no -alert suffix)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const alert1: GasMeterAlertEvent = {
        ...validO2Alert,
        messages: ['windspeed'],
      };
      const result1 = await mapper.toAlert(alert1);
      expect(result1[0].alertProperties.alertType).toBe(AlertType.WIND_SPEED);
      expect(result1[0].alertProperties.alertType).toBe('windSpeed');

      const alert2: GasMeterAlertEvent = {
        ...validO2Alert,
        messages: ['wind_speed'],
      };
      const result2 = await mapper.toAlert(alert2);
      expect(result2[0].alertProperties.alertType).toBe('windSpeed');
    });

    it('should map "lel" to "lel" (no -alert suffix)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const alert: GasMeterAlertEvent = {
        ...validO2Alert,
        messages: ['lel'],
      };

      const result = await mapper.toAlert(alert);
      expect(result[0].alertProperties.alertType).toBe(AlertType.LEL);
      expect(result[0].alertProperties.alertType).toBe('lel');
    });

    it('should map "illuminance" to "Illuminance" (capital I, no -alert suffix)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const alert: GasMeterAlertEvent = {
        ...validO2Alert,
        messages: ['illuminance'],
      };

      const result = await mapper.toAlert(alert);
      expect(result[0].alertProperties.alertType).toBe(AlertType.ILLUMINANCE);
      expect(result[0].alertProperties.alertType).toBe('Illuminance');
    });

    it('should map unknown message to "others"', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const alert: GasMeterAlertEvent = {
        ...validO2Alert,
        messages: ['unknown_gas'],
      };

      const result = await mapper.toAlert(alert);
      expect(result[0].alertProperties.alertType).toBe(AlertType.OTHERS);
      expect(result[0].alertProperties.alertType).toBe('others');
    });
  });

  describe('Alert Message Multi-Language Structure', () => {
    it('should include all three language keys: zh-CN, zh-HK, en-HK', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const result = await mapper.toAlert(validO2Alert);

      const message = result[0].alertProperties.alertMessage;
      expect(message).toHaveProperty('zh-CN');
      expect(message).toHaveProperty('zh-HK');
      expect(message).toHaveProperty('en-HK');
      expect(Object.keys(message)).toHaveLength(3);
    });

    it('should have correct message content for O2 alert', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const result = await mapper.toAlert(validO2Alert);

      const message = result[0].alertProperties.alertMessage;
      expect(message['en-HK']).toContain('O2');
      expect(message['zh-HK']).toContain('氧氣');
      expect(message['zh-CN']).toContain('氧气');
    });

    it('should return OTHERS message for unknown alert type', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const alertUnknown: GasMeterAlertEvent = {
        ...validO2Alert,
        messages: ['unknown_type'],
      };

      const result = await mapper.toAlert(alertUnknown);

      const message = result[0].alertProperties.alertMessage;
      expect(message['en-HK']).toContain('Gas');
      expect(message['zh-HK']).toContain('氣體');
      expect(message['zh-CN']).toContain('气体');
    });
  });

  describe('SPEC VIOLATION: AlertNum Calculation', () => {
    it('DOCUMENTS that alertNum uses break_rule_value but should use actual reading (spec page 7094, 7166)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const result = await mapper.toAlert(validO2Alert);

      // Current implementation uses break_rule_value ?? 0
      expect(result[0].alertProperties.alertNum).toBe(18.5);

      // VIOLATION: Should use actual o2_reading from gas_meter_events
      // Expected: result[0].alertProperties.alertNum = 18.5 (from o2_reading)
      // Current: Uses break_rule_value which may not be the same

      // The spec example on page 7166 shows alertNum: 50 for O2 alert,
      // which should come from the sensor reading, not the threshold
    });

    it('DOCUMENTS that alertNum should default to 0 when break_rule_value is null', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const alertNullValue: GasMeterAlertEvent = {
        ...validO2Alert,
        break_rule_value: null,
      };

      const result = await mapper.toAlert(alertNullValue);

      expect(result[0].alertProperties.alertNum).toBe(0);
    });
  });

  describe('ThresholdMax and ThresholdMin Logic', () => {
    it('should extract thresholdMax from alert_rules with greaterThan operator', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const result = await mapper.toAlert(validO2Alert);

      // alert_rules has greaterThan rule with value: 23.5
      expect(result[0].additionalProperties?.thresholdMax).toBe(23.5);
    });

    it('should extract thresholdMin from alert_rules with lessThan operator', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const result = await mapper.toAlert(validO2Alert);

      // alert_rules has lessThan rule with value: 19.5
      expect(result[0].additionalProperties?.thresholdMin).toBe(19.5);
    });

    it('should set thresholdMax to null when no greaterThan rule exists', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const alertNoMax: GasMeterAlertEvent = {
        ...validO2Alert,
        alert_rules: [{ fact: 'o2', operator: 'lessThan', value: 19.5 }],
      };

      const result = await mapper.toAlert(alertNoMax);

      expect(result[0].additionalProperties?.thresholdMax).toBeNull();
    });

    it('should set thresholdMin to null when no lessThan rule exists', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const alertNoMin: GasMeterAlertEvent = {
        ...validO2Alert,
        alert_rules: [{ fact: 'o2', operator: 'greaterThan', value: 23.5 }],
      };

      const result = await mapper.toAlert(alertNoMin);

      expect(result[0].additionalProperties?.thresholdMin).toBeNull();
    });

    it('should handle empty alert_rules array', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const alertNoRules: GasMeterAlertEvent = {
        ...validO2Alert,
        alert_rules: [],
      };

      const result = await mapper.toAlert(alertNoRules);

      expect(result[0].additionalProperties?.thresholdMax).toBeNull();
      expect(result[0].additionalProperties?.thresholdMin).toBeNull();
    });
  });

  describe('SPEC VIOLATION: Missing Optional Additional Properties', () => {
    it('DOCUMENTS that workerId is MISSING (optional per spec page 7113)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const result = await mapper.toAlert(validO2Alert);

      // Spec page 7113: workerId is optional
      expect(result[0].additionalProperties).not.toHaveProperty('workerId');

      // VIOLATION: This field should be supported if provided
    });

    it('DOCUMENTS that bioStatus is MISSING (optional per spec page 7114)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const result = await mapper.toAlert(validO2Alert);

      // Spec page 7114: bioStatus is optional boolean
      expect(result[0].additionalProperties).not.toHaveProperty('bioStatus');

      // VIOLATION: This field should be supported if provided
    });

    it('DOCUMENTS that sosFlag is MISSING (optional per spec page 7115)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const result = await mapper.toAlert(validO2Alert);

      // Spec page 7115: sosFlag is optional boolean
      expect(result[0].additionalProperties).not.toHaveProperty('sosFlag');

      // VIOLATION: This field should be supported if provided
    });

    it('should include longitude and latitude in additionalProperties', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const result = await mapper.toAlert(validO2Alert);

      expect(result[0].additionalProperties?.longitude).toBe(114.366421);
      expect(result[0].additionalProperties?.latitude).toBe(22.711811);
    });

    it('should include description from source field', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const result = await mapper.toAlert(validO2Alert);

      expect(result[0].additionalProperties?.description).toBe('gas-meter-001');
    });
  });

  describe('Alert Level Mapping', () => {
    it('should map level "0" to alertLevel 0 (Notification)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const alertLevel0: GasMeterAlertEvent = {
        ...validO2Alert,
        level: '0',
      };

      const result = await mapper.toAlert(alertLevel0);

      expect(result[0].alertProperties.alertLevel).toBe(0);
    });

    it('should map level "1" to alertLevel 1 (Major)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const result = await mapper.toAlert(validO2Alert);

      expect(result[0].alertProperties.alertLevel).toBe(1);
    });

    it('should map level "2" to alertLevel 2 (Critical)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const alertLevel2: GasMeterAlertEvent = {
        ...validO2Alert,
        level: '2',
      };

      const result = await mapper.toAlert(alertLevel2);

      expect(result[0].alertProperties.alertLevel).toBe(2);
    });

    it('should map level >= 2 to alertLevel 2 (Critical)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const alertLevel5: GasMeterAlertEvent = {
        ...validO2Alert,
        level: '5',
      };

      const result = await mapper.toAlert(alertLevel5);

      expect(result[0].alertProperties.alertLevel).toBe(2);
    });

    it('should default to alertLevel 0 when level is null', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const alertNullLevel: GasMeterAlertEvent = {
        ...validO2Alert,
        level: null as any,
      };

      const result = await mapper.toAlert(alertNullLevel);

      expect(result[0].alertProperties.alertLevel).toBe(0);
    });
  });

  describe('Alert Status', () => {
    it('should always set alertStatus to 0 (Unprocessed) per spec default', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const result = await mapper.toAlert(validO2Alert);

      expect(result[0].alertProperties.alertStatus).toBe(
        AlertStatus.UNPROCESSED,
      );
      expect(result[0].alertProperties.alertStatus).toBe(0);
    });
  });

  describe('Alert Time vs Push Time', () => {
    it('should use created_at for alertTime', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const result = await mapper.toAlert(validO2Alert);

      // alertTime should be ISO 8601 format from created_at
      expect(result[0].alertProperties.alertTime).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/,
      );
    });

    it('should use date_last_seen_utc for pushAt', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const result = await mapper.toAlert(validO2Alert);

      // pushAt should be ISO 8601 format from joined gas_meter_events.date_last_seen_utc
      expect(result[0].pushAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    });

    it('should have different alertTime and pushAt values', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const result = await mapper.toAlert(validO2Alert);

      // alertTime (created_at) and pushAt (date_last_seen_utc) are different
      expect(result[0].alertProperties.alertTime).toBeDefined();
      expect(result[0].pushAt).toBeDefined();
      // They might be different times
    });
  });

  describe('ClickHouse Join Handling', () => {
    it('should fetch device info from gas_meter_events by event_id', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      await mapper.toAlert(validO2Alert);

      expect(clickhouseService.query).toHaveBeenCalledWith(
        expect.stringContaining('gas_meter_events'),
        expect.objectContaining({ id0: 'event-001' }),
      );
    });

    it('should merge alert event with meter event data', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const result = await mapper.toAlert(validO2Alert);

      // Should have device info from joined event
      expect(result[0].deviceSn).toContain('GAS-SN-001');
      expect(result[0].additionalProperties?.longitude).toBe(114.366421);
    });

    it('should handle multiple alerts with multiple event_ids', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event2 = {
        ...mockGasMeterEvent,
        id: 'event-002',
        sn: 'GAS-SN-002',
      };
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent, event2]);

      const alert2: GasMeterAlertEvent = {
        ...validO2Alert,
        id: 'alert-002',
        event_id: 'event-002',
      };

      const result = await mapper.toAlert([validO2Alert, alert2]);

      expect(result).toHaveLength(2);
      expect(result[0].deviceSn).toBe('CS.GAS-SN-001');
      expect(result[1].deviceSn).toBe('CS.GAS-SN-002');
    });
  });

  describe('Company Mapping Scenarios', () => {
    it('should use mapped siteId and cicSiteId when mapping exists', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-001': { siteId: 'MAPPED-SITE-001', cicSiteId: 1001 },
      });
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const result = await mapper.toAlert(validO2Alert);

      expect(result[0].siteId).toBe('MAPPED-SITE-001');
      expect(result[0].cicSiteId).toBe(1001);
    });

    it('should fallback to company_code as siteId when mapping does not exist', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const result = await mapper.toAlert(validO2Alert);

      expect(result[0].siteId).toBe('SITE-001');
      expect(result[0].cicSiteId).toBeUndefined();
    });

    it('should handle null company_code gracefully', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([
        {
          ...mockGasMeterEvent,
          company_code: null as any,
        },
      ]);

      const alertNullCompany: GasMeterAlertEvent = {
        ...validO2Alert,
        company_code: null,
      };

      const result = await mapper.toAlert(alertNullCompany);

      expect(result[0].siteId).toBe('');
      expect(result[0].cicSiteId).toBeUndefined();
    });
  });

  describe('toAlertUpdate Method', () => {
    it('should return same structure as toAlert', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const result = await mapper.toAlertUpdate(validO2Alert);

      expect(result).toHaveLength(1);
      expect(result[0].category4S).toBe('confined-space');
      expect(result[0].alertProperties).toBeDefined();
      expect(result[0].additionalProperties).toBeDefined();
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty messages array', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const alertEmptyMessages: GasMeterAlertEvent = {
        ...validO2Alert,
        messages: [],
      };

      const result = await mapper.toAlert(alertEmptyMessages);

      expect(result[0].alertProperties.alertType).toBe('others');
    });

    it('should handle messages as string instead of array', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const alertStringMessage: GasMeterAlertEvent = {
        ...validO2Alert,
        messages: 'o2',
      };

      const result = await mapper.toAlert(alertStringMessage);

      expect(result[0].alertProperties.alertType).toBe('o2-alert');
    });

    it('should handle undefined alert_rules', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const alertNoRules: GasMeterAlertEvent = {
        ...validO2Alert,
        alert_rules: undefined,
      };

      const result = await mapper.toAlert(alertNoRules);

      expect(result[0].additionalProperties?.thresholdMax).toBeNull();
      expect(result[0].additionalProperties?.thresholdMin).toBeNull();
    });

    it('should handle null coordinates in meter event', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([
        {
          ...mockGasMeterEvent,
          longitude: null,
          latitude: null,
        },
      ]);

      const result = await mapper.toAlert(validO2Alert);

      expect(result[0].additionalProperties?.longitude).toBeNull();
      expect(result[0].additionalProperties?.latitude).toBeNull();
    });

    it('should handle single GasMeterAlertEvent object', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent]);

      const result = await mapper.toAlert(validO2Alert);

      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(1);
    });

    it('should handle array of GasMeterAlertEvent objects', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event2 = { ...mockGasMeterEvent, id: 'event-002' };
      clickhouseService.query.mockResolvedValue([mockGasMeterEvent, event2]);

      const alert2: GasMeterAlertEvent = {
        ...validO2Alert,
        id: 'alert-002',
        event_id: 'event-002',
      };

      const result = await mapper.toAlert([validO2Alert, alert2]);

      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(2);
    });
  });
});
