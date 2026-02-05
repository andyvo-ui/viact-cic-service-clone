import { Injectable } from '@nestjs/common';
import moment from 'moment-timezone';
import { McpAlertMapper } from '../../mcp/interfaces/mcp-alert-mapper.interface';
import type {
  McpAlert,
  McpAlertAdditionalProperties,
} from '../../mcp/interfaces/mcp-alert.interface';
import { AlertLevel } from '../../mcp/enums/alert-level.enum';
import { AlertStatus } from '../../mcp/enums/alert-status.enum';
import { CicSoftwareCategory } from '../../mcp/enums/software-category.enum';
import { CompanyService } from '../../company/services/company.service';
import { PermitLog } from '../entities/permit_log.entity';
import { PermitLogTypes } from '../interface';
import { PermitAlertType } from '../constants/alert-type.constant';
import { getPermitAlertMessage } from '../util';
import { InjectModel } from '@nestjs/sequelize';
import { Permit } from '../entities/permit.entity';

/**
 * PermitAlertMapper transforms PermitLog entities into McpAlert format
 *
 * Handles alert creation for:
 * - Permit expiration (EXPIRED log type) → EXPIRATION alert type, CRITICAL level
 * - Status changes (STATUS_CHANGED log type) → STATUS_CHANGE alert type, MAJOR level
 * - Other events → OTHERS alert type, NOTIFICATION level
 *
 * Uses CompanyService to resolve company codes to CIC site IDs.
 * Permits are categorized as SOFTWARE (E_PERMIT), not devices.
 */
@Injectable()
export class PermitAlertMapper implements McpAlertMapper<
  PermitLog[] | PermitLog
> {
  constructor(
    private readonly companyService: CompanyService,
    @InjectModel(Permit)
    private readonly permitRepo: typeof Permit,
  ) {}

  /**
   * Transform PermitLog(s) to McpAlert array
   *
   * @param source Single PermitLog or array of PermitLogs
   * @returns Promise<McpAlert[]> - Array of formatted alerts for MCP API
   */
  async toAlert(source: PermitLog[] | PermitLog): Promise<McpAlert[]> {
    const logs = Array.isArray(source) ? source : [source];

    // Resolve all company codes to CIC site IDs in batch
    const companyCodes = logs
      .map((log) => log.permit?.company_code)
      .filter(Boolean) as string[];

    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );

    return Promise.all(
      logs.map(async (log) => {
        const companyCode = log.permit?.company_code;
        const mapping = companyCode ? companyMapping[companyCode] : undefined;
        return await this.mapLogToAlert(log, mapping);
      }),
    );
  }

  /**
   * Map single PermitLog to McpAlert
   *
   * @param log PermitLog entity with related Permit entity
   * @param mapping Company code to CIC site ID mapping
   * @returns McpAlert formatted for MCP API
   */
  private async mapLogToAlert(
    log: PermitLog,
    mapping?: { siteId: string; cicSiteId?: number },
  ): Promise<McpAlert> {
    // Get permit from log.permit or query from database
    let permit = log.permit;

    if (!permit && log.permit_id) {
      const dbPermit = await this.permitRepo.findByPk(log.permit_id);
      if (dbPermit) {
        permit = dbPermit;
      }
    }

    // If still no permit, throw error
    if (!permit) {
      throw new Error(
        `Permit not found for PermitLog ${log.id} (permit_id: ${log.permit_id})`,
      );
    }

    return {
      category4S: CicSoftwareCategory.E_PERMIT, // Permits are software, not devices
      siteId: mapping?.siteId || permit.company_code,
      cicSiteId: mapping?.cicSiteId,
      deviceSn: permit.pId, // Use permit ID as device identifier
      pushAt: new Date().toISOString(),
      alertProperties: {
        alertId: log.id,
        alertType: this.getAlertType(log.type),
        alertLevel: this.getAlertLevel(log.type),
        alertStatus: AlertStatus.PROCESSED,
        alertMessage: getPermitAlertMessage(log),
        alertTime: moment(log.timestamps * 1000).toISOString(), // Convert seconds to ms
      },
      additionalProperties: this.buildAdditionalProperties(permit),
    };
  }

  /**
   * Map PermitLog type to CIC alert type code
   *
   * @param logType PermitLogTypes enum value
   * @returns PermitAlertType enum value
   */
  private getAlertType(logType: PermitLogTypes): PermitAlertType {
    switch (logType) {
      case PermitLogTypes.EXPIRED:
        return PermitAlertType.EXPIRATION;
      case PermitLogTypes.STATUS_CHANGED:
        return PermitAlertType.STATUS_CHANGE;
      default:
        return PermitAlertType.OTHERS;
    }
  }

  /**
   * Map PermitLog type to CIC alert level
   *
   * @param logType PermitLogTypes enum value
   * @returns AlertLevel enum value (0=Notification, 1=Major, 2=Critical)
   */
  private getAlertLevel(logType: PermitLogTypes): AlertLevel {
    switch (logType) {
      case PermitLogTypes.EXPIRED:
        return AlertLevel.CRITICAL; // Expired permits are critical
      case PermitLogTypes.STATUS_CHANGED:
        return AlertLevel.MAJOR; // Status changes are major
      default:
        return AlertLevel.NOTIFICATION; // Everything else is notification
    }
  }

  /**
   * Build additional properties for permit alerts
   * Uses description field to store permit-specific data
   *
   * @param permit Permit entity
   * @returns McpAlertAdditionalProperties with permit data in description
   */
  private buildAdditionalProperties(permit: {
    valid_end_time?: Date | string;
    status?: string;
  }): McpAlertAdditionalProperties {
    return {
      description: JSON.stringify({
        expirationTime: permit.valid_end_time
          ? typeof permit.valid_end_time === 'string'
            ? permit.valid_end_time
            : permit.valid_end_time.toISOString()
          : undefined,
        permitStatus: permit.status,
      }),
    };
  }
}
