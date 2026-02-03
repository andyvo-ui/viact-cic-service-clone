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
 * Field mapping from SmartWatchEvent to CMP metricType, unit, and dataType.
 * Only metric types from smart-monitoring-device Measurement Metric spec (Key + Additional Fields).
 */
interface FieldMappingConfig {
  metricType: string;
  unit: string;
  dataType: 'number' | 'integer' | 'boolean' | 'object';
  isAdditional?: boolean;
  transformer?: (value: unknown) => unknown;
}

const SMART_WATCH_MEASUREMENT_FIELD_MAP: Record<string, FieldMappingConfig> = {
  // Key Fields
  heart_rate: {
    metricType: 'heartRate',
    unit: 'bpm, /min',
    dataType: 'number',
  },
  temperature: {
    metricType: 'bodyTemperature',
    unit: 'Cel (°C)',
    dataType: 'number',
  },
  battery: { metricType: 'battery', unit: '%', dataType: 'number' },
  // Additional Fields
  systolic: {
    metricType: 'systolic',
    unit: 'mm[Hg]',
    dataType: 'number',
    isAdditional: true,
  },
  diastolic: {
    metricType: 'diastolic',
    unit: 'mm[Hg]',
    dataType: 'number',
    isAdditional: true,
  },
};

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
      return this.mapEventsToCmpMeasurement(deviceEvents, mapping);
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

  private mapEventsToCmpMeasurement(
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

    const { measurements, additionalMeasurements } = this.extractMeasurements(
      latestEvent,
      observedAt,
    );

    return {
      category4S: CicDeviceCategory.SMART_MONITORING_DEVICE,
      siteId,
      cicSiteId: mapping?.cicSiteId,
      deviceSn,
      pushAt,
      measurements,
      additionalMeasurements,
    };
  }

  /**
   * Extract measurement metrics from a SmartWatchEvent.
   * Only processes fields with explicit mappings in SMART_WATCH_MEASUREMENT_FIELD_MAP.
   */
  private extractMeasurements(
    event: SmartWatchEvent,
    observedAt: string,
  ): {
    measurements: CmpMeasurementMetricDto[];
    additionalMeasurements: CmpMeasurementMetricDto[];
  } {
    const measurements: CmpMeasurementMetricDto[] = [];
    const additionalMeasurements: CmpMeasurementMetricDto[] = [];
    const eventRecord = event as unknown as Record<string, unknown>;

    for (const [fieldName, value] of Object.entries(eventRecord)) {
      if (value === null || value === undefined) {
        continue;
      }

      const mapping = SMART_WATCH_MEASUREMENT_FIELD_MAP[fieldName];
      if (!mapping) {
        continue;
      }

      const convertedValue = (
        mapping.transformer
          ? mapping.transformer(value)
          : this.convertValueByDataType(value, mapping.dataType)
      ) as number | string | boolean | object;

      if (mapping.isAdditional) {
        additionalMeasurements.push({
          metricType: mapping.metricType,
          dataType: mapping.dataType,
          value: convertedValue,
          unit: mapping.unit,
          observedAt,
        });
      } else {
        measurements.push({
          metricType: mapping.metricType,
          dataType: mapping.dataType,
          value: convertedValue,
          unit: mapping.unit,
          observedAt,
        });
      }
    }

    // Location is a Key Field; add composite from latitude/longitude
    if (
      event.latitude != null &&
      event.longitude != null &&
      (event.latitude !== 0 || event.longitude !== 0)
    ) {
      measurements.push({
        metricType: 'location',
        dataType: 'object',
        value: {
          longitude: String(event.longitude),
          latitude: String(event.latitude),
        },
        unit: '{lat,long}',
        observedAt,
      });
    }

    if (event.online_status != null && event.online_status != undefined) {
      measurements.push({
        metricType: 'onlineStatus',
        dataType: 'boolean',
        value: event.online_status,
        unit: '-',
        observedAt,
      });
    }
    return { measurements, additionalMeasurements };
  }

  private convertValueByDataType(
    value: unknown,
    dataType: 'number' | 'integer' | 'boolean' | 'object',
  ): unknown {
    switch (dataType) {
      case 'number':
        return Number(value);
      case 'integer':
        return Math.floor(Number(value));
      case 'boolean':
        return Boolean(value);
      case 'object':
        return typeof value === 'object' ? value : value;
      default:
        return value;
    }
  }

  private encodeDeviceSn(deviceId: string): string {
    return encodeDeviceSn(CicDeviceCategory.SMART_MONITORING_DEVICE, deviceId);
  }
}
