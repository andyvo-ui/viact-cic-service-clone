import { Injectable } from '@nestjs/common';
import { McpDeviceMapper } from '../../mcp/interfaces/mcp-device-mapper.interface';
import {
  McpDevice,
  McpDeviceDelete,
  McpDeviceUpdate,
} from '../../mcp/interfaces/mcp-device.interface';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { ISmartGateDevice } from '../entities/smart-gate-device.entity';
import { CompanyService } from 'src/modules/company/services/company.service';
import { encodeDeviceSn } from 'src/modules/device/device.utils';

@Injectable()
export class SmartGateDeviceMapper implements McpDeviceMapper<
  ISmartGateDevice[] | ISmartGateDevice
> {
  constructor(private readonly companyService: CompanyService) {}

  async toCreate(
    source: ISmartGateDevice[] | ISmartGateDevice,
  ): Promise<McpDevice[]> {
    const devices = Array.isArray(source) ? source : [source];
    const companyCodes = devices.map((device) => device.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );
    return devices.map((device) =>
      this.mapDeviceToMcpDevice(device, companyMapping),
    );
  }

  async toUpdate(
    source: ISmartGateDevice[] | ISmartGateDevice,
  ): Promise<McpDeviceUpdate[]> {
    const devices = Array.isArray(source) ? source : [source];
    const companyCodes = devices.map((device) => device.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );
    return devices.map((device) =>
      this.mapDeviceToMcpDevice(device, companyMapping),
    );
  }

  async toDelete(
    source: ISmartGateDevice[] | ISmartGateDevice,
  ): Promise<McpDeviceDelete[]> {
    const devices = Array.isArray(source) ? source : [source];
    const companyCodes = devices.map((device) => device.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );
    return devices.map((device) => ({
      // because CIC does not support smart-gate category, we need to set category4S to others
      category4S: CicDeviceCategory.OTHERS,
      siteId: device.company_code,
      cicSiteId: companyMapping[device.company_code]?.cicSiteId,
      // we encode device sn with smart-gate category
      deviceSn: encodeDeviceSn(CicDeviceCategory.SMART_GATE, device.imei),
    }));
  }

  private mapDeviceToMcpDevice(
    device: ISmartGateDevice,
    companyMapping: { [key: string]: { siteId: string; cicSiteId?: number } },
  ): McpDevice {
    const siteId = device.company_code;
    const cicSiteId = companyMapping[siteId]?.cicSiteId;
    // we encode device sn with smart-gate category
    const deviceSn = encodeDeviceSn(CicDeviceCategory.SMART_GATE, device.imei);
    const lockType = 5; // other lock
    const blnState = 3; // idle
    const locationType = 1; // gps
    const longitude = device.object_mapping?.longitude?.toString() || undefined;
    const latitude = device.object_mapping?.latitude?.toString() || undefined;

    return {
      // because CIC does not support smart-gate category, we need to set category4S to others
      category4S: CicDeviceCategory.OTHERS,
      siteId,
      cicSiteId,
      deviceSn,
      pushAt: new Date().toISOString(),
      deviceProperties: {
        deviceSn,
        deviceName: device.name,
        lockType,
        blnState,
        locationType,
        longitude,
        latitude,
      },
    };
  }
}
