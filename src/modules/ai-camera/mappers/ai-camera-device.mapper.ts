import { Injectable } from '@nestjs/common';
import { Monitor } from '../entities/monitor.entity';
import { McpDeviceMapper } from '../../mcp/interfaces/mcp-device-mapper.interface';
import {
  McpDevice,
  McpDeviceDelete,
  McpDeviceUpdate,
} from '../../mcp/interfaces/mcp-device.interface';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';

@Injectable()
export class AiCameraDeviceMapper implements McpDeviceMapper<
  Monitor[] | Monitor
> {
  toCreate(source: Monitor[] | Monitor): McpDevice[] {
    const monitors = Array.isArray(source) ? source : [source];
    return monitors.map((monitor) => ({
      category4S: CicDeviceCategory.AI_MONITORING,
      siteId: monitor.company_code,
      cicSiteId: monitor.company?.cic_site_id,
      deviceSn: monitor.id,
      pushAt: new Date().toISOString(),
      deviceProperties: {
        deviceSn: monitor.id,
        deviceName: monitor.name,
        connectionUri: monitor.connection_uri,
        location: monitor.location,
      },
    }));
  }

  toUpdate(source: Monitor[] | Monitor): McpDeviceUpdate[] {
    const monitors = Array.isArray(source) ? source : [source];
    return monitors.map((monitor) => ({
      category4S: CicDeviceCategory.AI_MONITORING,
      siteId: monitor.company_code,
      cicSiteId: monitor.company?.cic_site_id,
      deviceSn: monitor.id,
      pushAt: new Date().toISOString(),
      deviceProperties: {
        deviceSn: monitor.id,
        deviceName: monitor.name,
        connectionUri: monitor.connection_uri,
        location: monitor.location,
      },
    }));
  }

  toDelete(source: Monitor[] | Monitor): McpDeviceDelete[] {
    const monitors = Array.isArray(source) ? source : [source];
    return monitors.map((monitor) => ({
      category4S: CicDeviceCategory.AI_MONITORING,
      siteId: monitor.company_code,
      cicSiteId: monitor.company?.cic_site_id,
      deviceSn: monitor.id,
    }));
  }
}
