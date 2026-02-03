import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { SmartLockAlertMapper } from './smart-lock-alert.mapper';
import { CompanyService } from '../../company/services/company.service';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { AlertLevel } from '../../mcp/enums/alert-level.enum';
import { AlertStatus } from '../../mcp/enums/alert-status.enum';
import { AlertType, getAlertMessage } from '../constants/alert-type.constant';
import { SmartLockAlertEvent } from '../entities/smart-lock-alert-event.interface';

describe('SmartLockAlertMapper', () => {
  let mapper: SmartLockAlertMapper;
  let companyService: jest.Mocked<CompanyService>;

  const fixedDatetime = new Date('2023-11-19T12:00:00+08:00');

  const baseEvent: SmartLockAlertEvent = {
    id: 'alert-001',
    asset_id: 'SN123456',
    company_code: 'SITE-ABC',
    alarm_type: 45,
    datetime: fixedDatetime,
  };

  beforeEach(async () => {
    const mockCompanyService = {
      findAndMapCompanyCodeWithCicSiteId: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SmartLockAlertMapper,
        {
          provide: CompanyService,
          useValue: mockCompanyService,
        },
      ],
    }).compile();

    mapper = module.get<SmartLockAlertMapper>(SmartLockAlertMapper);
    companyService = module.get(CompanyService);
  });

  describe('toAlert - CIC structure and types', () => {
    it('should output CIC-compliant key fields for a single valid event with mapping', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-ABC': { siteId: 'SITE-ABC', cicSiteId: 1001 },
      });

      const result = await mapper.toAlert(baseEvent);

      expect(result).toHaveLength(1);
      const alert = result[0];

      expect(alert.category4S).toBe(CicDeviceCategory.LOCK_KEY);
      expect(alert.category4S).toBe('lock-key');
      expect(alert.siteId).toBe('SITE-ABC');
      expect(alert.cicSiteId).toBe(1001);
      expect(alert.deviceSn).toBe('LK.SN123456');
      expect(alert.pushAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
      expect(alert.alertProperties.alertId).toBe('alert-001');
      expect([0, 1, 2]).toContain(alert.alertProperties.alertLevel);
      expect(alert.alertProperties.alertLevel).toBe(AlertLevel.NOTIFICATION);
      expect([0, 1, 2]).toContain(alert.alertProperties.alertStatus);
      expect(alert.alertProperties.alertStatus).toBe(AlertStatus.PROCESSED);
      expect(alert.alertProperties.alertMessage).toHaveProperty('en-HK');
      expect(alert.alertProperties.alertMessage).toHaveProperty('zh-HK');
      expect(alert.alertProperties.alertMessage).toHaveProperty('zh-CN');
      expect(typeof alert.alertProperties.alertMessage['en-HK']).toBe('string');
      expect(typeof alert.alertProperties.alertMessage['zh-HK']).toBe('string');
      expect(typeof alert.alertProperties.alertMessage['zh-CN']).toBe('string');
      expect(alert.alertProperties.alertTime).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/,
      );
    });

    it('should include additionalProperties with device-related fields when event has them', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const eventWithExtras: SmartLockAlertEvent = {
        ...baseEvent,
        gateway_id: 'GW-1',
        longitude: 114.1,
        latitude: 22.3,
        speed: 0,
        mileage: 100,
        cells: 'cell-1',
        describe: 'Some description',
        file_index: 'file-1',
      };

      const result = await mapper.toAlert(eventWithExtras);

      expect(result[0].additionalProperties).toBeDefined();
      expect(result[0].additionalProperties?.gatewayId).toBe('GW-1');
      expect(result[0].additionalProperties?.longitude).toBe(114.1);
      expect(result[0].additionalProperties?.latitude).toBe(22.3);
      expect(result[0].additionalProperties?.speed).toBe(0);
      expect(result[0].additionalProperties?.mileage).toBe(100);
      expect(result[0].additionalProperties?.cells).toBe('cell-1');
      expect(result[0].additionalProperties?.description).toBe(
        'Some description',
      );
      expect(result[0].additionalProperties?.fileIndex).toBe('file-1');
    });

    it('should map array of events to McpAlert array', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-ABC': { siteId: 'SITE-ABC', cicSiteId: 1 },
      });

      const events = [
        baseEvent,
        { ...baseEvent, id: 'alert-002', asset_id: 'SN789' },
      ];
      const result = await mapper.toAlert(events);

      expect(result).toHaveLength(2);
      expect(result[0].alertProperties.alertId).toBe('alert-001');
      expect(result[0].deviceSn).toBe('LK.SN123456');
      expect(result[1].alertProperties.alertId).toBe('alert-002');
      expect(result[1].deviceSn).toBe('LK.SN789');
    });
  });

  describe('toAlert - all alarm types', () => {
    const alarmTypeCases: Array<{
      alarm_type: number;
      expectedAlertType: string;
    }> = [
      { alarm_type: 40, expectedAlertType: 'lock-damaged' },
      { alarm_type: 41, expectedAlertType: 'motor-abnormality' },
      { alarm_type: 42, expectedAlertType: 'unlock-for-long-time' },
      { alarm_type: 43, expectedAlertType: 'failed-to-unlock' },
      { alarm_type: 44, expectedAlertType: 'others' },
      { alarm_type: 45, expectedAlertType: 'low-battery' },
      { alarm_type: 46, expectedAlertType: 'open-main-unit' },
      { alarm_type: 47, expectedAlertType: 'others' },
    ];

    alarmTypeCases.forEach(({ alarm_type, expectedAlertType }) => {
      it(`should map alarm_type ${alarm_type} to alertType "${expectedAlertType}"`, async () => {
        companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

        const event = { ...baseEvent, alarm_type };
        const result = await mapper.toAlert(event);

        expect(result[0].alertProperties.alertType).toBe(expectedAlertType);
        const expectedMessage = getAlertMessage(alarm_type);
        expect(result[0].alertProperties.alertMessage['en-HK']).toBe(
          expectedMessage['en-HK'],
        );
        expect(result[0].alertProperties.alertMessage['zh-HK']).toBe(
          expectedMessage['zh-HK'],
        );
        expect(result[0].alertProperties.alertMessage['zh-CN']).toBe(
          expectedMessage['zh-CN'],
        );
        expect(
          result[0].alertProperties.alertMessage['en-HK'].length,
        ).toBeGreaterThan(0);
      });
    });

    it('should map unknown alarm_type to "others" with default message', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = { ...baseEvent, alarm_type: 999 };
      const result = await mapper.toAlert(event);

      expect(result[0].alertProperties.alertType).toBe('others');
      expect(result[0].alertProperties.alertMessage['en-HK']).toBe('Others');
      expect(result[0].alertProperties.alertMessage['zh-HK']).toBe('其他');
      expect(result[0].alertProperties.alertMessage['zh-CN']).toBe('其他');
    });
  });

  describe('toAlert - invalid / missing / edge input', () => {
    it('should use company_code as siteId and undefined cicSiteId when mapping is empty', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(baseEvent);

      expect(result[0].siteId).toBe('SITE-ABC');
      expect(result[0].cicSiteId).toBeUndefined();
    });

    it('should map null alarm_type to "others" with default message', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = {
        ...baseEvent,
        alarm_type: null,
      } as unknown as SmartLockAlertEvent;
      const result = await mapper.toAlert(event);

      expect(result[0].alertProperties.alertType).toBe(
        String(AlertType.OTHERS),
      );
      expect(result[0].alertProperties.alertMessage['en-HK']).toBe('Others');
    });

    it('should map undefined alarm_type to "others" with default message', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = {
        ...baseEvent,
        alarm_type: undefined,
      } as unknown as SmartLockAlertEvent;
      const result = await mapper.toAlert(event);

      expect(result[0].alertProperties.alertType).toBe(
        String(AlertType.OTHERS),
      );
      expect(result[0].alertProperties.alertMessage['en-HK']).toBe('Others');
    });

    it('should not throw for invalid datetime and alertTime is present (current behavior)', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = {
        ...baseEvent,
        datetime: 'not-a-valid-date',
      };
      const result = await mapper.toAlert(event);

      expect(result).toHaveLength(1);
      expect(result[0].alertProperties.alertTime).toBeDefined();
      // moment() with invalid input may yield string, undefined, or object; document current behavior
      expect(['string', 'undefined', 'object']).toContain(
        typeof result[0].alertProperties.alertTime,
      );
    });

    it('should throw BadRequestException when asset_id is empty', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const event = { ...baseEvent, asset_id: '' };

      await expect(mapper.toAlert(event)).rejects.toThrow(BadRequestException);
    });

    it('should produce exact alertTime in ISO 8601 for valid datetime', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(baseEvent);

      expect(result[0].alertProperties.alertTime).toBe(
        fixedDatetime.toISOString(),
      );
    });
  });

  describe('toAlertUpdate', () => {
    it('should return same CIC-compliant shape as toAlert for single event', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-ABC': { siteId: 'SITE-ABC', cicSiteId: 1001 },
      });

      const result = await mapper.toAlertUpdate(baseEvent);

      expect(result).toHaveLength(1);
      expect(result[0].category4S).toBe(CicDeviceCategory.LOCK_KEY);
      expect(result[0].siteId).toBe('SITE-ABC');
      expect(result[0].cicSiteId).toBe(1001);
      expect(result[0].deviceSn).toBe('LK.SN123456');
      expect(result[0].alertProperties.alertId).toBe('alert-001');
      expect(result[0].alertProperties.alertType).toBe('low-battery');
      expect(result[0].alertProperties.alertMessage).toHaveProperty('en-HK');
      expect(result[0].alertProperties.alertMessage).toHaveProperty('zh-HK');
      expect(result[0].alertProperties.alertMessage).toHaveProperty('zh-CN');
    });
  });
});
