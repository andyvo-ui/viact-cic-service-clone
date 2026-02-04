import { Injectable } from '@nestjs/common';
import { McpSoftwareMapper } from '../../mcp/interfaces/mcp-software-mapper.interface';
import {
  McpSoftware,
  McpSoftwareDelete,
  McpSoftwareUpdate,
  EPermitProperties,
} from '../../mcp/interfaces/mcp-software.interface';
import { Permit } from '../entities/permit.entity';
import { CicSoftwareCategory } from '../../mcp/enums/software-category.enum';
import { CompanyService } from '../../company/services/company.service';
import { mapPermitStatusToEPermitStatus, getPermitPdfFile } from '../util';
import { uniq } from 'lodash';

/**
 * Maps Permit entities to MCP Software format
 * Transforms internal permit data to CIC SSSS API format for e-permit software
 */
@Injectable()
export class PermitSoftwareMapper implements McpSoftwareMapper<
  Permit[] | Permit
> {
  constructor(private readonly companyService: CompanyService) {}

  /**
   * Transform Permit entities to McpSoftware format for creation
   * @param source Single Permit or array of Permits
   * @returns Array of McpSoftware objects with epermitProperties
   */
  async toCreate(source: Permit[] | Permit): Promise<McpSoftware[]> {
    const permits = Array.isArray(source) ? source : [source];
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call
    const uniqueCompanyCodes = uniq(
      permits.map((permit) => permit.company_code),
    ) as string[];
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
  async toUpdate(source: Permit[] | Permit): Promise<McpSoftwareUpdate[]> {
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
  async toDelete(source: Permit[] | Permit): Promise<McpSoftwareDelete[]> {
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
    permit: Permit,
    mapping?: { siteId: string; cicSiteId?: number },
  ): McpSoftware {
    const siteId = mapping?.siteId || permit.company_code;

    // Build E-Permit specific properties
    const epermitProperties: EPermitProperties = {
      epermitId: permit.pId,
      epermitName: permit.name,
      epermitUrl: permit.file_url || getPermitPdfFile(permit.pId),
      epermitStatus: mapPermitStatusToEPermitStatus(
        permit.status,
        permit.is_draft,
      ),
      expirationTime: permit?.valid_end_time?.toISOString() || '',
      createTime: permit?.created_at?.toISOString() || '',
    };

    return {
      category4S: CicSoftwareCategory.E_PERMIT,
      siteId,
      cicSiteId: mapping?.cicSiteId,
      pushAt: permit.updated_at
        ? new Date(permit.updated_at).toISOString()
        : permit.created_at
          ? new Date(permit.created_at).toISOString()
          : new Date().toISOString(),
      epermitProperties,
    };
  }

  private mapPermitToSoftwareUpdate(
    permit: Permit,
    mapping?: { siteId: string; cicSiteId?: number },
  ): McpSoftwareUpdate {
    const siteId = mapping?.siteId || permit.company_code;

    // Build E-Permit specific properties
    const epermitProperties: EPermitProperties = {
      epermitName: permit.name,
      epermitUrl: permit.file_url || getPermitPdfFile(permit.pId),
      epermitStatus: mapPermitStatusToEPermitStatus(
        permit.status,
        permit.is_draft,
      ),
      expirationTime: permit?.valid_end_time?.toISOString() || '',
      createTime: permit?.created_at?.toISOString() || '',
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
