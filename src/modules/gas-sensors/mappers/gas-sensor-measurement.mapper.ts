import { Injectable } from '@nestjs/common';
import { GasMeterEvent } from '../entities/gas-meter-event.interface';
import { CompanyService } from '../../company/services/company.service';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { encodeDeviceSn } from '../../device/device.utils';
import {
  CmpMeasurementRequestDto,
  CmpMeasurementMetricDto,
  CMP_MEASUREMENT_FIELD_MAP,
  DEFAULT_READING_FIELD_CONFIG,
  EXCLUDED_EXTRACTION_FIELDS,
  FieldMappingConfig,
} from '../dto/cmp-measurement-request.dto';
import { formatTimestampWithTimezone } from '../../../common/utils/timestamp.util';

@Injectable()
export class GasSensorMeasurementMapper {
  constructor(private readonly companyService: CompanyService) {}

  /**
   * Transform GasMeterEvent array to CMP measurement request format
   * Groups measurements by device (sn + company_code) and maps all reading fields
   *
   * @param events Array of GasMeterEvent from RabbitMQ
   * @returns Array of CmpMeasurementRequestDto grouped by device
   */
  async toCmpMeasurements(
    events: GasMeterEvent[] | GasMeterEvent,
  ): Promise<CmpMeasurementRequestDto[]> {
    const eventArray = Array.isArray(events) ? events : [events];
    if (!eventArray.length) {
      return [];
    }

    // Get company mapping for all events
    const companyMapping = await this.getCompanyMapping(eventArray);

    // Group events by device (sn + company_code)
    const groupedByDevice = this.groupEventsByDevice(eventArray);

    // Transform each device group to CMP format
    return Object.entries(groupedByDevice).map(([deviceKey, deviceEvents]) => {
      const firstEvent = deviceEvents[0];
      const mapping = companyMapping[firstEvent.company_code];

      return this.mapDeviceEventsToCmpMeasurement(
        deviceEvents,
        mapping,
      );
    });
  }

  /**
   * Get company mapping for all unique company codes in events
   */
  private async getCompanyMapping(
    events: GasMeterEvent[],
  ): Promise<Record<string, { siteId: string; cicSiteId?: number }>> {
    const companyCodes = [
      ...new Set(events.map((event) => event.company_code)),
    ];
    return await this.companyService.findAndMapCompanyCodeWithCicSiteId(
      companyCodes,
    );
  }

  /**
   * Group events by device key (sn + company_code)
   */
  private groupEventsByDevice(
    events: GasMeterEvent[],
  ): Record<string, GasMeterEvent[]> {
    return events.reduce(
      (acc, event) => {
        const deviceKey = `${event.company_code}:${event.sn}`;
        if (!acc[deviceKey]) {
          acc[deviceKey] = [];
        }
        acc[deviceKey].push(event);
        return acc;
      },
      {} as Record<string, GasMeterEvent[]>,
    );
  }

  /**
   * Map device events to CMP measurement request format
   * Takes the latest event (by date_last_seen_utc) and extracts all measurements
   */
  private mapDeviceEventsToCmpMeasurement(
    deviceEvents: GasMeterEvent[],
    mapping?: { siteId: string; cicSiteId?: number },
  ): CmpMeasurementRequestDto {
    // Use the latest event (most recent date_last_seen_utc)
    const latestEvent = deviceEvents.reduce((latest, current) => {
      const latestDate = new Date(latest.date_last_seen_utc).getTime();
      const currentDate = new Date(current.date_last_seen_utc).getTime();
      return currentDate > latestDate ? current : latest;
    });

    const deviceSn = this.encodeDeviceSn(latestEvent.sn);
    const siteId = mapping?.siteId || latestEvent.company_code;
    const pushAt = formatTimestampWithTimezone(
      latestEvent.date_last_seen_utc,
    )!;
    const observedAt = pushAt; // Use same timestamp for observedAt

    // Extract all measurements from the latest event
    const measurements = this.extractMeasurements(latestEvent, observedAt);

    return {
      category4S: CicDeviceCategory.CONFINED_SPACE,
      siteId,
      cicSiteId: mapping?.cicSiteId,
      deviceSn,
      pushAt,
      measurements,
    };
  }

  /**
   * Extract all measurement metrics from a GasMeterEvent
   * Dynamically handles both known and unknown measurement fields
   */
  private extractMeasurements(
    event: GasMeterEvent,
    observedAt: string,
  ): CmpMeasurementMetricDto[] {
    const measurements: CmpMeasurementMetricDto[] = [];
    const eventRecord = event as unknown as Record<string, any>;

    // Process all fields in the event object
    for (const [fieldName, value] of Object.entries(eventRecord)) {
      // Skip excluded fields and null/undefined values
      if (
        EXCLUDED_EXTRACTION_FIELDS.has(fieldName) ||
        value === null ||
        value === undefined
      ) {
        continue;
      }

      // Check if field has explicit mapping
      const mapping = CMP_MEASUREMENT_FIELD_MAP[fieldName];

      if (mapping) {
        // Use explicit mapping configuration
        const transformedValue = mapping.transformer
          ? mapping.transformer(value, event)
          : this.convertValueByDataType(value, mapping.dataType);

        measurements.push({
          metricType: mapping.metricType,
          dataType: mapping.dataType,
          value: transformedValue,
          unit: mapping.unit,
          observedAt,
        });
      } else if (this.isReadingField(fieldName)) {
        // Dynamic handling for unknown *_reading fields
        const metricType = this.deriveMetricTypeFromFieldName(fieldName);
        const config = this.getDefaultConfigForField(fieldName, metricType);

        measurements.push({
          metricType,
          dataType: config.dataType,
          value: this.convertValueByDataType(value, config.dataType),
          unit: config.unit,
          observedAt,
        });
      }
      // Other fields (like latitude/longitude) are handled separately below
    }

    // Add location measurement if latitude and longitude are available
    // This is a composite field that requires special handling
    if (
      event.latitude !== null &&
      event.latitude !== undefined &&
      event.longitude !== null &&
      event.longitude !== undefined &&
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

  /**
   * Check if a field name matches the pattern of a reading field
   */
  private isReadingField(fieldName: string): boolean {
    return fieldName.endsWith('_reading') || fieldName.endsWith('_Reading');
  }

  /**
   * Derive metricType from field name for unknown fields
   * Example: "new_sensor_reading" -> "new_sensor"
   */
  private deriveMetricTypeFromFieldName(fieldName: string): string {
    // Remove _reading suffix and convert to lowercase
    return fieldName
      .replace(/_reading$/i, '')
      .toLowerCase();
  }

  /**
   * Get default configuration for an unknown field
   * Can be extended to provide smarter defaults based on field name patterns
   */
  private getDefaultConfigForField(
    fieldName: string,
    metricType: string,
  ): FieldMappingConfig {
    // You can add pattern-based logic here
    // For example, detect unit from field name or use defaults
    return {
      metricType,
      ...DEFAULT_READING_FIELD_CONFIG,
      // Could add smart defaults based on field name patterns:
      // unit: fieldName.includes('temp') ? 'Cel' : '',
    };
  }

  /**
   * Convert value to the specified data type
   */
  private convertValueByDataType(
    value: any,
    dataType: 'number' | 'string' | 'integer' | 'boolean' | 'object',
  ): any {
    switch (dataType) {
      case 'number':
        return Number(value);
      case 'integer':
        return Math.floor(Number(value));
      case 'boolean':
        return Boolean(value);
      case 'string':
        return String(value);
      case 'object':
        return typeof value === 'object' ? value : JSON.parse(String(value));
      default:
        return value;
    }
  }

  /**
   * Encode device SN with category prefix
   */
  private encodeDeviceSn(deviceId: string): string {
    return encodeDeviceSn(CicDeviceCategory.CONFINED_SPACE, deviceId);
  }
}
