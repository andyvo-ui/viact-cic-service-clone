import { Injectable } from '@nestjs/common';
import { McpSoftwareMapper } from '../../mcp/interfaces/mcp-software-mapper.interface';
import {
  McpSoftware,
  McpSoftwareDelete,
  McpSoftwareUpdate,
  EPermitProperties,
} from '../../mcp/interfaces/mcp-software.interface';
import { CicSoftwareCategory } from '../../mcp/enums/software-category.enum';
import { CompanyService } from '../../company/services/company.service';
import { mapPermitStatusToEPermitStatus, getPermitPdfFile } from '../util';
import { uniq } from 'lodash';
import { PermitStatus } from '../entities/permit.entity';

/**
 * Plain object interface for Permit data (not Sequelize model)
 * Used to avoid Sequelize initialization issues in E2E tests
 */
interface PermitPlainObject {
  pId: string;
  name?: string;
  file_url?: string;
  status?: PermitStatus;
  is_draft?: boolean;
  valid_end_time?: Date | string;
  created_at?: Date | string;
  updated_at?: Date | string;
  company_code: string;
}

/**
 * Maps Permit entities to MCP Software format
 * Transforms internal permit data to CIC SSSS API format for e-permit software
 */
@Injectable()
export class PermitSoftwareMapper implements McpSoftwareMapper<
  PermitPlainObject[] | PermitPlainObject
> {
  constructor(private readonly companyService: CompanyService) {}

  /**
   * Transform Permit entities to McpSoftware format for creation
   * @param source Single Permit or array of Permits
   * @returns Array of McpSoftware objects with epermitProperties
   */
  async toCreate(
    source: PermitPlainObject[] | PermitPlainObject,
  ): Promise<McpSoftware[]> {
    const permits = Array.isArray(source) ? source : [source];

    const uniqueCompanyCodes = uniq(
      permits.map((permit) => permit.company_code),
    );
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        uniqueCompanyCodes,
      );

    return permits.map((permit) =>
      this.mapPermitToSoftware(permit, companyMapping[permit.company_code]),
    );
  }

  /**
   * Transform Permit entities to McpSoftwareUpdate format
   * @param source Single Permit or array of Permits
   * @returns Array of McpSoftwareUpdate objects with id field
   */
  async toUpdate(
    source: PermitPlainObject[] | PermitPlainObject,
  ): Promise<McpSoftwareUpdate[]> {
    const permits = Array.isArray(source) ? source : [source];
    const companyCodes = permits.map((permit) => permit.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );

    return permits.map((permit) => {
      const software = this.mapPermitToSoftwareUpdate(
        permit,
        companyMapping[permit.company_code],
      );
      return {
        ...software,
        id: permit.pId, // Add id field for update operations
      } as McpSoftwareUpdate;
    });
  }

  /**
   * Transform Permit entities to McpSoftwareDelete format
   * Minimal structure for deletion operations
   * @param source Single Permit or array of Permits
   * @returns Array of McpSoftwareDelete objects
   */
  async toDelete(
    source: PermitPlainObject[] | PermitPlainObject,
  ): Promise<McpSoftwareDelete[]> {
    const permits = Array.isArray(source) ? source : [source];
    const companyCodes = permits.map((permit) => permit.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );

    return permits.map((permit) => ({
      category4S: CicSoftwareCategory.E_PERMIT,
      siteId:
        companyMapping[permit.company_code]?.siteId || permit.company_code,
      cicSiteId: companyMapping[permit.company_code]?.cicSiteId,
      id: permit.pId,
    }));
  }

  /**
   * Core mapping logic: transform Permit entity to McpSoftware format
   * @param permit Permit entity
   * @param mapping Company code to siteId/cicSiteId mapping
   * @returns McpSoftware object with epermitProperties
   */
  private mapPermitToSoftware(
    permit: PermitPlainObject,
    mapping?: { siteId: string; cicSiteId?: number },
  ): McpSoftware {
    const siteId = mapping?.siteId || permit.company_code;

    // Build E-Permit specific properties
    const epermitProperties: EPermitProperties = {
      epermitId: permit.pId,
      epermitName: permit.name ?? 'N/A',
      epermitUrl: permit.file_url || getPermitPdfFile(permit.pId),
      epermitStatus: mapPermitStatusToEPermitStatus(
        permit.status ?? PermitStatus.OPEN,
        permit.is_draft ?? false,
      ),
      expirationTime: permit?.valid_end_time
        ? typeof permit.valid_end_time === 'string'
          ? permit.valid_end_time
          : permit.valid_end_time.toISOString()
        : '1970-01-01T00:00:00Z',
      createTime: permit?.created_at
        ? typeof permit.created_at === 'string'
          ? permit.created_at
          : permit.created_at.toISOString()
        : '1970-01-01T00:00:00Z',
    };

    return {
      category4S: CicSoftwareCategory.E_PERMIT,
      siteId,
      cicSiteId: mapping?.cicSiteId,
      pushAt: permit.updated_at
        ? typeof permit.updated_at === 'string'
          ? permit.updated_at
          : permit.updated_at.toISOString()
        : permit.created_at
          ? typeof permit.created_at === 'string'
            ? permit.created_at
            : permit.created_at.toISOString()
          : new Date().toISOString(),
      epermitProperties,
    };
  }

  private mapPermitToSoftwareUpdate(
    permit: PermitPlainObject,
    mapping?: { siteId: string; cicSiteId?: number },
  ): McpSoftwareUpdate {
    const siteId = mapping?.siteId || permit.company_code;

    // Build E-Permit specific properties
    const epermitProperties: EPermitProperties = {
      epermitName: permit.name ?? 'N/A',
      epermitUrl: permit.file_url || getPermitPdfFile(permit.pId),
      epermitStatus: mapPermitStatusToEPermitStatus(
        permit.status ?? PermitStatus.OPEN,
        permit.is_draft ?? false,
      ),
      expirationTime: permit?.valid_end_time
        ? typeof permit.valid_end_time === 'string'
          ? permit.valid_end_time
          : permit.valid_end_time.toISOString()
        : '1970-01-01T00:00:00Z',
      createTime: permit?.created_at
        ? typeof permit.created_at === 'string'
          ? permit.created_at
          : permit.created_at.toISOString()
        : '1970-01-01T00:00:00Z',
    };

    return {
      id: permit.pId,
      category4S: CicSoftwareCategory.E_PERMIT,
      siteId,
      cicSiteId: mapping?.cicSiteId,
      epermitProperties,
    };
  }
}
