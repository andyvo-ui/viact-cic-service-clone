import { Injectable } from '@nestjs/common';
import Detection from '../entities/detection.entity';
import { McpAlertMapper } from '../../mcp/interfaces/mcp-alert-mapper.interface';
import {
  McpAlert,
  McpAlertMedia,
  McpAlertMessage,
} from '../../mcp/interfaces/mcp-alert.interface';
import {
  getAlertMessageFromEngine,
  getAlertMessageIdFromEngine,
} from '../constants';
import { CicDeviceCategory } from 'src/modules/mcp/enums/device-category.enum';

@Injectable()
export class AiCameraAlertMapper implements McpAlertMapper<
  Detection[] | Detection
> {
  toAlert(source: Detection[] | Detection): McpAlert[] {
    const detections = Array.isArray(source) ? source : [source];
    return detections.map((detection) => this.mapDetectionToAlert(detection));
  }

  toAlertMedia(source: Detection[] | Detection): McpAlertMedia[] {
    const detections = Array.isArray(source) ? source : [source];
    return detections
      .filter((detection) => Boolean(detection.video_url))
      .map((detection) => ({
        alertId: detection.id,
        pushAt: new Date().toISOString(),
        videoUrl: detection.video_url,
        siteId:
          detection.company?.company_code ||
          detection.monitor?.company_code ||
          '',
        cicSiteId: detection.company?.cic_site_id,
        category4S: CicDeviceCategory.AI_MONITORING,
        deviceSn: detection.monitor?.sn || detection.monitor_id || '',
      }));
  }

  toAlertUpdate(source: Detection[] | Detection): McpAlert[] {
    const detections = Array.isArray(source) ? source : [source];
    return detections.map((detection) => {
      const monitor = detection.monitor;
      const company = detection.company;
      const siteId = company?.company_code || monitor?.company_code || '';
      const cicSiteId = company?.cic_site_id
        ? Number(company.cic_site_id)
        : undefined;
      const deviceSn = detection.monitor_id;

      return {
        category4S: CicDeviceCategory.AI_MONITORING,
        siteId,
        cicSiteId,
        deviceSn,
        pushAt: new Date().toISOString(),
        alertProperties: {
          alertId: detection.id,
          alertType:
            getAlertMessageIdFromEngine(detection.engine)?.toString() ||
            detection.engine ||
            'unknown',
          alertLevel: 0,
          alertStatus: 1,
          alertMessage:
            getAlertMessageFromEngine(detection.engine) ||
            this.buildFallbackMessage(detection.engine),
          alertTime: (detection.timestamp || new Date()).toISOString(),
        },
        additionalProperties: {
          imageUrl: detection.image_url,
          licensePlate: detection.license_plate,
        },
      };
    });
  }

  private mapDetectionToAlert(detection: Detection): McpAlert {
    const monitor = detection.monitor;
    const company = detection.company;
    const siteId = company?.company_code || monitor?.company_code || '';
    const cicSiteId = company?.cic_site_id;
    const deviceSn = detection.monitor_id;
    const alertType =
      getAlertMessageIdFromEngine(detection.engine)?.toString() ||
      detection.engine ||
      'unknown';

    const alertMessage =
      getAlertMessageFromEngine(detection.engine) ||
      this.buildFallbackMessage(detection.engine);

    const alertStatus = detection.approved === 'approved' ? 2 : 0;
    const alertLevel = 0; // default: Notification

    return {
      category4S: CicDeviceCategory.AI_MONITORING,
      siteId,
      cicSiteId,
      deviceSn,
      pushAt: new Date().toISOString(),
      alertProperties: {
        alertId: detection.id,
        alertType,
        alertLevel,
        alertStatus,
        alertMessage,
        alertTime: (detection.timestamp || new Date()).toISOString(),
      },
      additionalProperties: {
        imageUrl: detection.image_url,
        licensePlate: detection.license_plate,
      },
    };
  }

  private buildFallbackMessage(engine?: string): McpAlertMessage {
    const content = engine || 'unknown';
    return {
      'en-HK': content,
      'zh-HK': content,
      'zh-CN': content,
    };
  }
}
