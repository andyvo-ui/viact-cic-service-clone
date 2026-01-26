import { Injectable } from '@nestjs/common';
import { CmpOAuthService } from './cmp-oauth.service';
import { McpAlertMapper } from '../interfaces/mcp-alert-mapper.interface';
import { McpDeviceMapper } from '../interfaces/mcp-device-mapper.interface';
import { McpLogService } from '../services/mcp-log.service';
import { McpBaseData } from '../interfaces/mcp-alert.interface';
import {
  McpLogAction,
  McpLogResource,
  McpLogStatus,
} from '../interfaces/mcp-log.interface';

@Injectable()
export class McpService {
  constructor(
    private readonly cmpOAuthService: CmpOAuthService,
    private readonly mcpLogService: McpLogService,
  ) {}

  async pushAlerts<TSource>(
    source: TSource,
    mapper: McpAlertMapper<TSource>,
  ): Promise<void> {
    const alerts = await mapper.toAlert(source);
    if (!alerts.length) {
      return;
    }
    try {
      await this.cmpOAuthService.callApi('/api/v1/alerts', 'POST', alerts);
      await this.logDataGroupedBySite(
        alerts,
        McpLogAction.CREATE,
        McpLogResource.ALERT,
      );
    } catch (error: unknown) {
      await this.logDataGroupedBySite(
        alerts,
        McpLogAction.CREATE,
        McpLogResource.ALERT,
        McpLogStatus.ERROR,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }

  async updateAlerts<TSource>(
    source: TSource,
    mapper: McpAlertMapper<TSource>,
  ): Promise<void> {
    if (!mapper.toAlertUpdate) {
      return;
    }
    const updates = await mapper.toAlertUpdate(source);
    for (const update of updates) {
      if (!update.alertProperties.alertId) {
        continue;
      }
      try {
        await this.cmpOAuthService.callApi(
          `/api/v1/alerts/${update.alertProperties.alertId}`,
          'PATCH',
          update,
        );
        await this.logDataGroupedBySite(
          [update],
          McpLogAction.UPDATE,
          McpLogResource.ALERT,
        );
      } catch (error: unknown) {
        await this.logDataGroupedBySite(
          [update],
          McpLogAction.UPDATE,
          McpLogResource.ALERT,
          McpLogStatus.ERROR,
          error instanceof Error ? error.message : 'Unknown error',
        );
        throw error;
      }
    }
  }

  async pushAlertMedias<TSource>(
    source: TSource,
    mapper: McpAlertMapper<TSource>,
  ): Promise<void> {
    if (!mapper.toAlertMedia) {
      return;
    }
    const medias = await mapper.toAlertMedia(source);
    if (!medias.length) {
      return;
    }
    try {
      await this.cmpOAuthService.callApi(
        '/api/v1/alerts/medias',
        'POST',
        medias,
      );
      await this.logDataGroupedBySite(
        medias,
        McpLogAction.CREATE,
        McpLogResource.ALERT_MEDIA,
      );
    } catch (error: unknown) {
      await this.logDataGroupedBySite(
        medias,
        McpLogAction.CREATE,
        McpLogResource.ALERT_MEDIA,
        McpLogStatus.ERROR,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }

  async pushDevices<TSource>(
    source: TSource,
    mapper: McpDeviceMapper<TSource>,
  ): Promise<void> {
    const devices = await mapper.toCreate(source);
    if (!devices.length) {
      return;
    }
    try {
      await this.cmpOAuthService.callApi('/api/v1/devices', 'POST', devices);
      await this.logDataGroupedBySite(
        devices,
        McpLogAction.CREATE,
        McpLogResource.DEVICE,
      );
    } catch (error: unknown) {
      await this.logDataGroupedBySite(
        devices,
        McpLogAction.CREATE,
        McpLogResource.DEVICE,
        McpLogStatus.ERROR,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }

  async updateDevices<TSource>(
    source: TSource,
    mapper: McpDeviceMapper<TSource>,
  ): Promise<void> {
    const updates = await mapper.toUpdate(source);
    for (const update of updates) {
      try {
        await this.cmpOAuthService.callApi(
          `/api/v1/devices/${update.deviceProperties.deviceSn}`,
          'PATCH',
          update,
          undefined,
          update.siteId,
        );
        await this.logDataGroupedBySite(
          [update],
          McpLogAction.UPDATE,
          McpLogResource.DEVICE,
        );
      } catch (error: unknown) {
        await this.logDataGroupedBySite(
          [update],
          McpLogAction.UPDATE,
          McpLogResource.DEVICE,
          McpLogStatus.ERROR,
          error instanceof Error ? error.message : 'Unknown error',
        );
        throw error;
      }
    }
  }

  async deleteDevices<TSource>(
    source: TSource,
    mapper: McpDeviceMapper<TSource>,
  ): Promise<void> {
    const deletions = await mapper.toDelete(source);
    for (const deletion of deletions) {
      try {
        await this.cmpOAuthService.callApi(
          `/api/v1/devices/${deletion.deviceSn}`,
          'DELETE',
          undefined,
          undefined,
          deletion.siteId,
        );
        await this.logDataGroupedBySite(
          [deletion],
          McpLogAction.DELETE,
          McpLogResource.DEVICE,
        );
      } catch (error: unknown) {
        await this.logDataGroupedBySite(
          [deletion],
          McpLogAction.DELETE,
          McpLogResource.DEVICE,
          McpLogStatus.ERROR,
          error instanceof Error ? error.message : 'Unknown error',
        );
        throw error;
      }
    }
  }

  private async logDataGroupedBySite(
    entries: McpBaseData[],
    action: McpLogAction,
    resource: McpLogResource,
    status: McpLogStatus = McpLogStatus.SUCCESS,
    errorMessage?: string,
  ): Promise<void> {
    const grouped = entries.reduce(
      (acc, entry) => {
        const key = `${entry.category4S ?? ''}:${entry.siteId ?? ''}:${entry.cicSiteId ?? ''}`;
        if (!acc[key]) {
          acc[key] = [];
        }
        acc[key].push(entry);
        return acc;
      },
      {} as Record<string, McpBaseData[]>,
    );

    await Promise.all(
      Object.entries(grouped).map(async ([, group]) => {
        await this.mcpLogService.log({
          timestamp: new Date().toISOString(),
          action,
          resource,
          category4S: group[0].category4S,
          siteId: group[0].siteId,
          deviceSn: group[0].deviceSn,
          cicSiteId: group[0].cicSiteId
            ? Number(group[0].cicSiteId)
            : undefined,
          status,
          errorMessage,
          payload: group,
        });
      }),
    );
  }
}
