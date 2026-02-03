import { Injectable } from '@nestjs/common';
import { SmartLockEvent } from '../entities/smart-lock-event.interface';
import { CompanyService } from '../../company/services/company.service';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { encodeDeviceSn } from '../../device/device.utils';
import {
  CmpMeasurementRequestDto,
  CmpMeasurementMetricDto,
} from '../../mcp/interfaces/cmp-measurement.interface';
import { formatTimestampWithTimezone } from '../../../common/utils/timestamp.util';

/**
 * Map smart lock event_type to CMP lockEvent value ("locked" | "unlocked")
 * Per docs: lock-key metricType lockEvent is required, value: "locked" or "unlocked"
 */
const EVENT_TYPE_TO_LOCK_STATE: Record<string, 'locked' | 'unlocked'> = {
  unlock: 'unlocked',
  into_the_area_unblocked: 'unlocked',
  unpack_door: 'unlocked',
  close_the_lock: 'locked',
  out_of_the_area_seal: 'locked',
  close_box_door: 'locked',
};

@Injectable()
export class SmartLockMeasurementMapper {
  constructor(private readonly companyService: CompanyService) {}

  /**
   * Transform SmartLockEvent array to CMP measurement request format (lock-key category).
   * Groups by device (asset_id + company_code), maps event_type → lockEvent, optional location.
   *
   * @param events Array of SmartLockEvent from RabbitMQ
   * @returns Array of CmpMeasurementRequestDto grouped by device
   */
  async toCmpMeasurements(
    events: SmartLockEvent[] | SmartLockEvent,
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
      return this.mapEventToCmpMeasurements(deviceEvents, mapping);
    });
  }

  private async getCompanyMapping(
    events: SmartLockEvent[],
  ): Promise<Record<string, { siteId: string; cicSiteId?: number }>> {
    const companyCodes = [
      ...new Set(events.map((event) => event.company_code)),
    ];
    return await this.companyService.findAndMapCompanyCodeWithCicSiteId(
      companyCodes,
    );
  }

  private groupEventsByDevice(
    events: SmartLockEvent[],
  ): Record<string, SmartLockEvent[]> {
    return events.reduce(
      (acc, event) => {
        const deviceKey = `${event.company_code}:${event.asset_id}`;
        if (!acc[deviceKey]) {
          acc[deviceKey] = [];
        }
        acc[deviceKey].push(event);
        return acc;
      },
      {} as Record<string, SmartLockEvent[]>,
    );
  }

  private mapEventToCmpMeasurements(
    deviceEvents: SmartLockEvent[],
    mapping?: { siteId: string; cicSiteId?: number },
  ): CmpMeasurementRequestDto {
    const latestEvent = deviceEvents.reduce((latest, current) => {
      const latestDate = new Date(latest.datetime).getTime();
      const currentDate = new Date(current.datetime).getTime();
      return currentDate > latestDate ? current : latest;
    });

    const deviceSn = encodeDeviceSn(
      CicDeviceCategory.LOCK_KEY,
      latestEvent.asset_id,
    );
    const siteId = mapping?.siteId ?? latestEvent.company_code;
    const pushAt =
      formatTimestampWithTimezone(latestEvent.datetime) ??
      new Date().toISOString();
    const observedAt = pushAt;

    const measurements = this.extractMeasurements(latestEvent, observedAt);

    return {
      category4S: CicDeviceCategory.LOCK_KEY,
      siteId,
      cicSiteId: mapping?.cicSiteId,
      deviceSn,
      pushAt,
      measurements,
    };
  }

  // CIC Lock Key's measurements types:
  // - lockEvent
  // - battery
  // - onlineStatus
  // - signalStrength
  private extractMeasurements(
    event: SmartLockEvent,
    observedAt: string,
  ): CmpMeasurementMetricDto[] {
    const measurements: CmpMeasurementMetricDto[] = [];

    if (event.lock_status != undefined && event.lock_status != null) {
      measurements.push({
        metricType: 'lockEvent',
        dataType: 'string',
        value: event.lock_status,
        unit: '-',
        observedAt,
      });
    }

    if (event.battery != undefined && event.battery != null) {
      measurements.push({
        metricType: 'battery',
        dataType: 'number',
        value: event.battery,
        unit: '%',
        observedAt,
      });
    }

    if (event.online_status != undefined && event.online_status != null) {
      measurements.push({
        metricType: 'onlineStatus',
        dataType: 'boolean',
        value: event.online_status,
        unit: '-',
        observedAt,
      });
    }

    measurements.push({
      metricType: 'signalStrength',
      dataType: 'number',
      value: event.signal_strength ?? 100,
      unit: '%',
      observedAt,
    });

    return measurements;
  }
}
