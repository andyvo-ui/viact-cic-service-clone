import { Injectable } from '@nestjs/common';
import { Monitor } from '../entities/monitor.entity';
import { McpDeviceMapper } from '../../mcp/interfaces/mcp-device-mapper.interface';
import {
  McpDevice,
  McpDeviceDelete,
  McpDeviceUpdate,
} from '../../mcp/interfaces/mcp-device.interface';
import { CompanyService } from 'src/modules/company/services/company.service';
import { encodeDeviceSn } from 'src/modules/device/device.utils';
import { getAiMonitorCategory4SFromEngine } from '../constants';

@Injectable()
export class AiCameraDeviceMapper implements McpDeviceMapper<
  Monitor[] | Monitor
> {
  constructor(private readonly companyService: CompanyService) {}

  async toCreate(source: Monitor[] | Monitor): Promise<McpDevice[]> {
    const monitors = Array.isArray(source) ? source : [source];
    const companyCodes = monitors.map((monitor) => monitor.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );

    return monitors.map((monitor) =>
      this.mapDeviceToMcpDevice(monitor, companyMapping),
    );
  }

  async toUpdate(source: Monitor[] | Monitor): Promise<McpDeviceUpdate[]> {
    const monitors = Array.isArray(source) ? source : [source];
    const companyCodes = monitors.map((monitor) => monitor.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );

    return monitors.map((monitor) =>
      this.mapDeviceToMcpDevice(monitor, companyMapping),
    );
  }

  async toDelete(source: Monitor[] | Monitor): Promise<McpDeviceDelete[]> {
    const monitors = Array.isArray(source) ? source : [source];
    const companyCodes = monitors.map((monitor) => monitor.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );

    return monitors.map((monitor) => ({
      category4S: getAiMonitorCategory4SFromEngine(monitor.engines),
      siteId: monitor.company_code,
      cicSiteId: companyMapping[monitor.company_code]?.cicSiteId,
      deviceSn: encodeDeviceSn(
        getAiMonitorCategory4SFromEngine(monitor.engines),
        monitor.id,
      ),
    }));
  }

  private mapDeviceToMcpDevice(
    device: Monitor,
    companyMapping: { [key: string]: { siteId: string; cicSiteId?: number } },
  ): McpDevice {
    const siteId = device.company_code;
    const cicSiteId = companyMapping[siteId]?.cicSiteId;
    const category4S = getAiMonitorCategory4SFromEngine(device.engines);
    const deviceSn = encodeDeviceSn(category4S, device.id);

    return {
      category4S,
      siteId,
      cicSiteId,
      pushAt: new Date(device.updated_at).toISOString(),
      deviceProperties: {
        deviceSn,
        deviceName: device.name,
      },
      machineProperties: {
        machineId: 'N/A',
        machineType: 'unknown',
      },
      additionalProperties: {
        remark: device.description || 'N/A',
        streamUrl: device.connection_uri,
        locationDesc: device.location || 'N/A',
      },
    };
  }
}
