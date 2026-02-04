import { Injectable } from '@nestjs/common';
import { McpDeviceMapper } from '../../mcp/interfaces/mcp-device-mapper.interface';
import {
  McpDevice,
  McpDeviceDelete,
  McpDeviceUpdate,
} from '../../mcp/interfaces/mcp-device.interface';
import { GasDeviceWithMapping } from '../entities/gas-device.interface';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { encodeDeviceSn } from '../../device/device.utils';
import { CompanyService } from '../../company/services/company.service';
import { LocationType } from '../constants/location-type.constant';
import { formatTimestampWithTimezone } from '../../../common/utils/timestamp.util';

@Injectable()
export class GasSensorDeviceMapper implements McpDeviceMapper<
  GasDeviceWithMapping[] | GasDeviceWithMapping
> {
  constructor(private readonly companyService: CompanyService) {}

  async toCreate(
    source: GasDeviceWithMapping[] | GasDeviceWithMapping,
  ): Promise<McpDevice[]> {
    const devices = this.normalizeToArray(source);
    const companyMapping = await this.getCompanyMapping(devices);
    return devices.map((device) =>
      this.mapDevice(device, companyMapping[device.company_code]),
    );
  }

  async toUpdate(
    source: GasDeviceWithMapping[] | GasDeviceWithMapping,
  ): Promise<McpDeviceUpdate[]> {
    const devices = this.normalizeToArray(source);
    const companyMapping = await this.getCompanyMapping(devices);
    return devices.map(
      (device) =>
        this.mapDevice(
          device,
          companyMapping[device.company_code],
        ) as McpDeviceUpdate,
    );
  }

  async toDelete(
    source: GasDeviceWithMapping[] | GasDeviceWithMapping,
  ): Promise<McpDeviceDelete[]> {
    const devices = this.normalizeToArray(source);
    const companyMapping = await this.getCompanyMapping(devices);
    return devices.map((device) => ({
      category4S: CicDeviceCategory.CONFINED_SPACE,
      siteId:
        companyMapping[device.company_code]?.siteId || device.company_code,
      cicSiteId: companyMapping[device.company_code]?.cicSiteId,
      deviceSn: this.encodeDeviceSn(device.device_id),
    }));
  }

  private normalizeToArray(
    source: GasDeviceWithMapping[] | GasDeviceWithMapping,
  ): GasDeviceWithMapping[] {
    return Array.isArray(source) ? source : [source];
  }

  private async getCompanyMapping(
    devices: GasDeviceWithMapping[],
  ): Promise<Record<string, { siteId: string; cicSiteId?: number }>> {
    const companyCodes = devices.map((device) => device.company_code);
    return await this.companyService.findAndMapCompanyCodeWithCicSiteId(
      companyCodes,
    );
  }

  private mapDevice(
    device: GasDeviceWithMapping,
    mapping?: { siteId: string; cicSiteId?: number },
  ): McpDevice {
    const deviceSn = this.encodeDeviceSn(device.device_id);
    const siteId = mapping?.siteId || device.company_code;
    const locationType = this.determineLocationType(device.parent_type);

    return {
      category4S: CicDeviceCategory.CONFINED_SPACE,
      siteId,
      cicSiteId: mapping?.cicSiteId,
      pushAt: formatTimestampWithTimezone(new Date(device.updated_at))!,
      deviceProperties: {
        deviceSn,
        deviceName: device.name?.trim() || device.device_id,
        // description: device.alias?.trim() || undefined,
        locationType,
      },
      additionalProperties: {
        planX:
          locationType === LocationType.FLOOR_PLAN_POSITIONING &&
          device.longitude !== null &&
          device.longitude !== undefined
            ? String(device.longitude)
            : undefined,
        planY:
          locationType === LocationType.FLOOR_PLAN_POSITIONING &&
          device.latitude !== null &&
          device.latitude !== undefined
            ? String(device.latitude)
            : undefined,
        longitude:
          locationType === LocationType.GPS_POSITIONING &&
          device.longitude !== null &&
          device.longitude !== undefined
            ? String(device.longitude)
            : undefined,
        latitude:
          locationType === LocationType.GPS_POSITIONING &&
          device.latitude !== null &&
          device.latitude !== undefined
            ? String(device.latitude)
            : undefined,
      },
    };
  }

  private determineLocationType(
    parentType: string | null | undefined,
  ): LocationType {
    return parentType === 'floor'
      ? LocationType.FLOOR_PLAN_POSITIONING
      : LocationType.GPS_POSITIONING;
  }

  private encodeDeviceSn(deviceId: string): string {
    return encodeDeviceSn(CicDeviceCategory.CONFINED_SPACE, deviceId);
  }
}
