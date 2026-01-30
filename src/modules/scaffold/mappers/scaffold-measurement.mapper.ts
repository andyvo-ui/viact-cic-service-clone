import { Injectable } from '@nestjs/common';
import { CompanyService } from '../../company/services/company.service';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { encodeDeviceSn } from '../../device/device.utils';
import ScaffoldAlert from '../entities/scaffold-alert.entity';
import {
  CmpMeasurementRequestDto,
  CmpMeasurementMetricDto,
} from '../../mcp/interfaces/cmp-measurement.interface';
import { formatTimestampWithTimezone } from '../../../common/utils/timestamp.util';

@Injectable()
export class ScaffoldMeasurementMapper {
  constructor(private readonly companyService: CompanyService) {}

  /**
   * Transform ScaffoldAlert array to CMP measurement request format
   * Groups measurements by device (device_id + company_code) and maps sensor data
   *
   * @param alerts Array of ScaffoldAlert from RabbitMQ (these are actually measurement records)
   * @returns Array of CmpMeasurementRequestDto grouped by device
   */
  async toCmpMeasurements(
    alerts: ScaffoldAlert[] | ScaffoldAlert,
  ): Promise<CmpMeasurementRequestDto[]> {
    const alertArray = Array.isArray(alerts) ? alerts : [alerts];
    if (!alertArray.length) {
      return [];
    }

    // Get company mapping for all alerts
    const companyMapping = await this.getCompanyMapping(alertArray);

    // Group alerts by device (device_id + company_code)
    const groupedByDevice = this.groupAlertsByDevice(alertArray);

    // Transform each device group to CMP format
    return Object.entries(groupedByDevice).map(([, deviceAlerts]) => {
      const firstAlert = deviceAlerts[0];
      const mapping = companyMapping[firstAlert.company_code];

      return this.mapDeviceAlertsToCmpMeasurement(deviceAlerts, mapping);
    });
  }

  /**
   * Get company mapping for all unique company codes in alerts
   */
  private async getCompanyMapping(
    alerts: ScaffoldAlert[],
  ): Promise<Record<string, { siteId: string; cicSiteId?: number }>> {
    const companyCodes = [
      ...new Set(alerts.map((alert) => alert.company_code)),
    ];
    return await this.companyService.findAndMapCompanyCodeWithCicSiteId(
      companyCodes,
    );
  }

  /**
   * Group alerts by device key (device_id + company_code)
   */
  private groupAlertsByDevice(
    alerts: ScaffoldAlert[],
  ): Record<string, ScaffoldAlert[]> {
    return alerts.reduce(
      (acc, alert) => {
        const deviceKey = `${alert.company_code}:${alert.device_id}`;
        if (!acc[deviceKey]) {
          acc[deviceKey] = [];
        }
        acc[deviceKey].push(alert);
        return acc;
      },
      {} as Record<string, ScaffoldAlert[]>,
    );
  }

  /**
   * Map device alerts to CMP measurement format
   * Uses the latest alert (most recent timestamp) for device info
   * Maps all sensor data to measurements
   */
  private mapDeviceAlertsToCmpMeasurement(
    deviceAlerts: ScaffoldAlert[],
    mapping?: { siteId: string; cicSiteId?: number },
  ): CmpMeasurementRequestDto {
    // Sort by timestamp descending to get latest alert first
    const sortedAlerts = [...deviceAlerts].sort((a, b) => {
      const dateA = new Date(a.timestamp).getTime();
      const dateB = new Date(b.timestamp).getTime();
      return dateB - dateA;
    });
    const latestAlert = sortedAlerts[0];

    const deviceSn = encodeDeviceSn(
      CicDeviceCategory.SCAFFOLD_COUPLER,
      latestAlert.device_id,
    );
    const siteId = mapping?.siteId || latestAlert.company_code;
    // pushAt: Data push time (ISO 8601) - current time when pushing to API
    const pushAt = new Date().toISOString();

    // Extract measurements from latest alert
    // According to CIC docs: measurements should include battery (if available)
    // location and onlineStatus are not available in entity, so skip them
    // Map all other sensor data to additionalMeasurements
    // Map remaining fields to additionalProperties
    const measurements: CmpMeasurementMetricDto[] = [];
    const additionalMeasurements: CmpMeasurementMetricDto[] = [];
    // observedAt: Time the measurement was taken (ISO 8601)
    const observedAt = formatTimestampWithTimezone(latestAlert.timestamp)!;

    // Primary measurements - battery (according to docs and available in data)
    measurements.push({
      metricType: 'battery',
      dataType: 'number',
      value: latestAlert.battery_percentage ?? 0,
      unit: '%',
      observedAt,
    });

    // Additional measurements - other sensor data
    additionalMeasurements.push(
      {
        metricType: 'angle',
        dataType: 'number',
        value: latestAlert.angle ?? 0,
        unit: 'deg',
        observedAt,
      },
      {
        metricType: 'angleDeviation',
        dataType: 'number',
        value: latestAlert.angle_deviation ?? 0,
        unit: 'deg',
        observedAt,
      },
      {
        metricType: 'temperature',
        dataType: 'number',
        value: latestAlert.temperature ?? 0,
        unit: 'Cel',
        observedAt,
      },
      {
        metricType: 'humidity',
        dataType: 'number',
        value: latestAlert.humidity ?? 0,
        unit: '%',
        observedAt,
      },
      {
        metricType: 'pressure',
        dataType: 'number',
        value: latestAlert.pressure ?? 0,
        unit: 'Pa',
        observedAt,
      },
      {
        metricType: 'normalAngle',
        dataType: 'number',
        value: latestAlert.normal_angle ?? 0,
        unit: 'deg',
        observedAt,
      },
    );

    // Additional properties
    // According to CIC docs: only coordinateSystem is defined
    // If not available, default to "N/A" (following digitalized tracking system pattern)
    const additionalProperties: Record<string, unknown> = {
      coordinateSystem: 'N/A', // Entity doesn't have coordinateSystem field
    };

    return {
      category4S: CicDeviceCategory.SCAFFOLD_COUPLER,
      siteId,
      cicSiteId: mapping?.cicSiteId,
      deviceSn,
      pushAt,
      measurements,
      additionalMeasurements:
        additionalMeasurements.length > 0 ? additionalMeasurements : undefined,
      additionalProperties:
        Object.keys(additionalProperties).length > 0
          ? additionalProperties
          : undefined,
    };
  }
}
