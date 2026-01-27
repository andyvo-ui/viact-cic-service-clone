import { Injectable, Logger } from '@nestjs/common';
import { CmpOAuthService } from './cmp-oauth.service';
import { McpAlertMapper } from '../interfaces/mcp-alert-mapper.interface';
import { McpDeviceMapper } from '../interfaces/mcp-device-mapper.interface';
import { McpSoftwareMapper } from '../interfaces/mcp-software-mapper.interface';
import { McpLogService } from '../services/mcp-log.service';
import { McpBaseData } from '../interfaces/mcp-alert.interface';
import {
  type McpSoftware,
  type McpSoftwareUpdate,
  type McpSoftwareDelete,
  type McpSoftwareBaseData,
} from '../interfaces/mcp-software.interface';
import {
  McpLogAction,
  McpLogResource,
  McpLogStatus,
} from '../interfaces/mcp-log.interface';
import { CicSoftwareCategory } from '../enums/software-category.enum';
import { CicDeviceCategory } from '../enums/device-category.enum';

@Injectable()
export class McpService {
  private readonly logger = new Logger(McpService.name);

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

  // ==================== SOFTWARE METHODS ====================

  /**
   * Push software data to CMP
   * API: POST /api/v1/software/{category4S}
   * Based on CIC SSSS API Software-001
   */
  async pushSoftware<TSource>(
    source: TSource,
    mapper: McpSoftwareMapper<TSource>,
  ): Promise<void> {
    const software = await mapper.toCreate(source);
    if (!software.length) {
      return;
    }
    try {
      // Group by category4S since endpoint requires it
      const grouped = software.reduce(
        (acc, item) => {
          const key = String(item.category4S);
          if (!acc[key]) acc[key] = [];
          acc[key].push(item);
          return acc;
        },
        {} as Record<string, McpSoftware[]>,
      );

      // Push each category separately
      for (const [category4S, items] of Object.entries(grouped)) {
        await this.cmpOAuthService.callApi(
          `/api/v1/software/${category4S}`,
          'POST',
          items,
        );
      }

      await this.logDataGroupedBySite(
        software,
        McpLogAction.CREATE,
        McpLogResource.SOFTWARE,
      );
    } catch (error: unknown) {
      await this.logDataGroupedBySite(
        software,
        McpLogAction.CREATE,
        McpLogResource.SOFTWARE,
        McpLogStatus.ERROR,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }

  /**
   * Update software data in CMP
   * API: PATCH /api/v1/software/{category4S}/{id}
   * Based on CIC SSSS API Software-002
   */
  async updateSoftware<TSource>(
    source: TSource,
    mapper: McpSoftwareMapper<TSource>,
  ): Promise<void> {
    const updates = await mapper.toUpdate(source);
    for (const update of updates) {
      // Get ID from software properties (epermitId, machineId, trainingId, etc.)
      const softwareId = this.getSoftwareId(update);
      if (!softwareId) {
        this.logger.warn('Software ID not found in update payload, skipping');
        continue;
      }

      try {
        await this.cmpOAuthService.callApi(
          `/api/v1/software/${update.category4S}/${softwareId}`,
          'PATCH',
          update,
          undefined,
          update.siteId,
        );
        await this.logDataGroupedBySite(
          [update],
          McpLogAction.UPDATE,
          McpLogResource.SOFTWARE,
        );
      } catch (error: unknown) {
        await this.logDataGroupedBySite(
          [update],
          McpLogAction.UPDATE,
          McpLogResource.SOFTWARE,
          McpLogStatus.ERROR,
          error instanceof Error ? error.message : 'Unknown error',
        );
        throw error;
      }
    }
  }

  /**
   * Delete software data from CMP
   * API: DELETE /api/v1/software/{category4S}/{id}
   * Based on CIC SSSS API Software-003
   */
  async deleteSoftware<TSource>(
    source: TSource,
    mapper: McpSoftwareMapper<TSource>,
  ): Promise<void> {
    const deletions = await mapper.toDelete(source);
    for (const deletion of deletions) {
      const softwareId = this.getSoftwareId(deletion);
      if (!softwareId) {
        this.logger.warn('Software ID not found in deletion payload, skipping');
        continue;
      }

      try {
        await this.cmpOAuthService.callApi(
          `/api/v1/software/${deletion.category4S}/${softwareId}`,
          'DELETE',
          undefined,
          undefined,
          deletion.siteId,
        );
        await this.logDataGroupedBySite(
          [deletion],
          McpLogAction.DELETE,
          McpLogResource.SOFTWARE,
        );
      } catch (error: unknown) {
        await this.logDataGroupedBySite(
          [deletion],
          McpLogAction.DELETE,
          McpLogResource.SOFTWARE,
          McpLogStatus.ERROR,
          error instanceof Error ? error.message : 'Unknown error',
        );
        throw error;
      }
    }
  }

  /**
   * Extract software ID from payload based on category type
   * According to CIC docs, software ID is in properties, not at top level:
   * - digitalised-tracking-system: plantToolProperties.machineId
   * - e-permit: epermitProperties.epermitId
   * - vr-training: vrTrainingProperties.trainingId
   */
  private getSoftwareId(
    data: McpSoftwareUpdate | McpSoftwareDelete | McpSoftware,
  ): string | null {
    // Software ID is always in softwareProperties
    if ('softwareProperties' in data && data.softwareProperties) {
      const props = data.softwareProperties;
      // Try different ID fields based on category4S
      // Type-safe access: check each property type
      if ('machineId' in props && typeof props.machineId === 'string') {
        return props.machineId;
      }
      if ('epermitId' in props && typeof props.epermitId === 'string') {
        return props.epermitId;
      }
      if ('trainingId' in props && typeof props.trainingId === 'string') {
        return props.trainingId;
      }
    }
    return null;
  }

  // ==================== PRIVATE HELPER ====================

  private async logDataGroupedBySite(
    entries: (McpBaseData | McpSoftwareBaseData)[],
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
      {} as Record<string, (McpBaseData | McpSoftwareBaseData)[]>,
    );

    await Promise.all(
      Object.entries(grouped).map(async ([, group]) => {
        const firstEntry: McpBaseData | McpSoftwareBaseData = group[0];
        // Extract deviceSn/softwareId based on entry type
        // For devices: deviceSn is at top level
        // For software: ID is in softwareProperties (softwareProperties.machineId, softwareProperties.epermitId, etc.)
        let identifier = '';
        if ('deviceSn' in firstEntry && firstEntry.deviceSn) {
          identifier = firstEntry.deviceSn;
        } else {
          // For software, extract ID from softwareProperties
          identifier =
            this.getSoftwareId(
              firstEntry as McpSoftwareUpdate | McpSoftwareDelete | McpSoftware,
            ) || '';
        }
        // Extract category4S with proper type
        // TypeScript needs assertion because union type narrowing doesn't work here
        // Both McpBaseData and McpSoftwareBaseData have category4S, but TypeScript
        // can't properly narrow the union type, so we use assertion for type safety
        const category4S = firstEntry.category4S as unknown as
          | CicDeviceCategory
          | CicSoftwareCategory;
        await this.mcpLogService.log({
          timestamp: new Date().toISOString(),
          action,
          resource,
          category4S,
          siteId: firstEntry.siteId,
          deviceSn: identifier,
          cicSiteId: firstEntry.cicSiteId
            ? Number(firstEntry.cicSiteId)
            : undefined,
          status,
          errorMessage,
          payload: group,
        });
      }),
    );
  }
}
