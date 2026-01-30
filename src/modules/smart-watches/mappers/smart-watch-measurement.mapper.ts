import { Injectable } from '@nestjs/common';
import { SmartWatchEvent } from '../entities/smart-watch-event.interface';
import { CompanyService } from '../../company/services/company.service';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { encodeDeviceSn } from '../../device/device.utils';
import {
  CmpMeasurementRequestDto,
  CmpMeasurementMetricDto,
} from '../../mcp/interfaces/cmp-measurement.interface';
import { formatTimestampWithTimezone } from '../../../common/utils/timestamp.util';

/**
 * Field mapping from SmartWatchEvent to CMP metricType, unit, and dataType
 */
const SMART_WATCH_MEASUREMENT_FIELD_MAP: Record<
  string,
  { metricType: string; unit: string; dataType: 'number' | 'integer' }
> = {
  heart_rate: { metricType: 'heart_rate', unit: 'bpm', dataType: 'number' },
  temperature: { metricType: 'temperature', unit: 'Cel', dataType: 'number' },
  blood_oxygen: { metricType: 'blood_oxygen', unit: '%', dataType: 'number' },
  blood_pressure_systolic: {
    metricType: 'blood_pressure_systolic',
    unit: 'mmHg',
    dataType: 'number',
  },
  blood_pressure_diastolic: {
    metricType: 'blood_pressure_diastolic',
    unit: 'mmHg',
    dataType: 'number',
  },
  step_count: { metricType: 'step_count', unit: 'count', dataType: 'integer' },
  calorie: { metricType: 'calorie', unit: 'kcal', dataType: 'number' },
  distance_travel: {
    metricType: 'distance_travel',
    unit: 'm',
    dataType: 'number',
  },
  battery: { metricType: 'battery', unit: '%', dataType: 'number' },
  fatigue: { metricType: 'fatigue', unit: '', dataType: 'number' },
};

const EXCLUDED_EXTRACTION_FIELDS = new Set([
  'id',
  'timestamp',
  'sn',
  'company_code',
  'event',
  'mode',
  'rssi',
  'on_body',
  'watch_off',
  'helmet_off',
  'clock_in',
  'health_abnormal',
  'area_in',
  'geo_fence',
  'standstill',
  'fall',
  'sos',
  'in_boundary',
  'restricted_zones',
  'safety_zones',
  'standstill_est_time',
  'location_id',
  'worker_id',
  'floor',
  'alert_level',
  'latitude',
  'longitude', // Handled separately as composite location field
]);

@Injectable()
export class SmartWatchMeasurementMapper {
  constructor(private readonly companyService: CompanyService) {}

  /**
   * Transform SmartWatchEvent array to CMP measurement request format
   * Groups measurements by device (sn + company_code) and maps vital/health fields
   *
   * @param events Array of SmartWatchEvent from RabbitMQ
   * @returns Array of CmpMeasurementRequestDto grouped by device
   */
  async toCmpMeasurements(
    events: SmartWatchEvent[] | SmartWatchEvent,
  ): Promise<CmpMeasurementRequestDto[]> {
    const eventArray = Array.isArray(events) ? events : [events];
    if (!eventArray.length) {
      return [];
    }

    const companyMapping = await this.getCompanyMapping(eventArray);
    const groupedByDevice = this.groupEventsByDevice(eventArray);

    return Object.entries(groupedByDevice).map(([_, deviceEvents]) => {
      const firstEvent = deviceEvents[0];
      const mapping = companyMapping[firstEvent.company_code];
      return this.mapDeviceEventsToCmpMeasurement(deviceEvents, mapping);
    });
  }

  private async getCompanyMapping(
    events: SmartWatchEvent[],
  ): Promise<Record<string, { siteId: string; cicSiteId?: number }>> {
    const companyCodes = [
      ...new Set(events.map((event) => event.company_code)),
    ];
    return await this.companyService.findAndMapCompanyCodeWithCicSiteId(
      companyCodes,
    );
  }

  private groupEventsByDevice(
    events: SmartWatchEvent[],
  ): Record<string, SmartWatchEvent[]> {
    return events.reduce(
      (acc, event) => {
        const deviceKey = `${event.company_code}:${event.sn}`;
        if (!acc[deviceKey]) {
          acc[deviceKey] = [];
        }
        acc[deviceKey].push(event);
        return acc;
      },
      {} as Record<string, SmartWatchEvent[]>,
    );
  }

  private mapDeviceEventsToCmpMeasurement(
    deviceEvents: SmartWatchEvent[],
    mapping?: { siteId: string; cicSiteId?: number },
  ): CmpMeasurementRequestDto {
    const latestEvent = deviceEvents.reduce((latest, current) => {
      const latestDate = new Date(latest.timestamp).getTime();
      const currentDate = new Date(current.timestamp).getTime();
      return currentDate > latestDate ? current : latest;
    });

    const deviceSn = this.encodeDeviceSn(latestEvent.sn);
    const siteId = mapping?.siteId ?? latestEvent.company_code;
    const pushAt = formatTimestampWithTimezone(latestEvent.timestamp)!;
    const observedAt = pushAt;

    const measurements = this.extractMeasurements(latestEvent, observedAt);

    return {
      category4S: CicDeviceCategory.SMART_MONITORING_DEVICE,
      siteId,
      cicSiteId: mapping?.cicSiteId,
      deviceSn,
      pushAt,
      measurements,
    };
  }

  private extractMeasurements(
    event: SmartWatchEvent,
    observedAt: string,
  ): CmpMeasurementMetricDto[] {
    const measurements: CmpMeasurementMetricDto[] = [];
    const eventRecord = event as unknown as Record<string, unknown>;

    for (const [fieldName, value] of Object.entries(eventRecord)) {
      if (
        EXCLUDED_EXTRACTION_FIELDS.has(fieldName) ||
        value === null ||
        value === undefined
      ) {
        continue;
      }

      const mapping = SMART_WATCH_MEASUREMENT_FIELD_MAP[fieldName];
      if (mapping) {
        const convertedValue =
          mapping.dataType === 'integer'
            ? Math.floor(Number(value))
            : Number(value);
        measurements.push({
          metricType: mapping.metricType,
          dataType: mapping.dataType,
          value: convertedValue,
          unit: mapping.unit,
          observedAt,
        });
      }
    }

    if (
      event.latitude != null &&
      event.longitude != null &&
      (event.latitude !== 0 || event.longitude !== 0)
    ) {
      measurements.push({
        metricType: 'location',
        dataType: 'object',
        value: {
          longitude: event.longitude,
          latitude: event.latitude,
        },
        unit: '{lat,long}',
        observedAt,
      });
    }

    return measurements;
  }

  private encodeDeviceSn(deviceId: string): string {
    return encodeDeviceSn(CicDeviceCategory.SMART_MONITORING_DEVICE, deviceId);
  }
}
