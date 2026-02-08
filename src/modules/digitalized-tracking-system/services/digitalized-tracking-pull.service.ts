import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { WhereOptions } from 'sequelize';
import Inventory from '../entities/inventory.entity';
import { InjectModel } from '@nestjs/sequelize';
import { PaginationService } from '../../../common/services/pagination.service';
import { numberToStringBidirectional } from '../../../common/utils/string-hash.util';
import { QuerySoftwareDto } from '../../software/dto/query-software.dto';
import { McpSoftware } from '../../mcp/interfaces/mcp-software.interface';
import { PlantToolSoftwareMapper } from '../mappers/plant-tool-software.mapper';
import { SoftwareFetchService } from '../../software/software-fetch.service';
import { MissingParamException } from '../../../common/exceptions/missing-param.exception';
import { CompanyService } from 'src/modules/company/services/company.service';

/**
 * Pull service for Digitalized Tracking System (Software-based)
 * Implements SoftwareFetchService for Software-004 and Software-005 APIs
 */
@Injectable()
export class DigitalizedTrackingPullService implements SoftwareFetchService {
  private readonly logger = new Logger(DigitalizedTrackingPullService.name);

  constructor(
    @InjectModel(Inventory)
    private readonly inventoryRepository: typeof Inventory,
    private readonly paginationService: PaginationService,
    private readonly plantToolSoftwareMapper: PlantToolSoftwareMapper,
    private readonly companyService: CompanyService,
  ) {}

  /**
   * Get paginated list of software (Software-004)
   * @param query Query parameters (siteId, cicSiteId, pageNum, pageSize)
   * @returns Paginated software list
   */
  async getSoftwares(query: QuerySoftwareDto): Promise<{
    totalCount: number;
    pageNum: number;
    pageSize: number;
    list: McpSoftware[];
  }> {
    const additionalWhere: WhereOptions = {};

    // Build where clause based on siteId or cicSiteId
    if (query.siteId) {
      additionalWhere.company_code = query.siteId;
    } else if (query.cicSiteId) {
      const company = await this.companyService.findByCicSiteId(
        query.cicSiteId,
      );
      if (!company) {
        throw new BadRequestException('Company not found');
      }
      additionalWhere.company_code = company.company_code;
    } else {
      // CIC spec (Appendix K, Page 197): Missing parameters → 10002
      throw new MissingParamException('missing parameters: siteId');
    }

    // Query with pagination
    // CIC spec (Section 5.2.4): Sort by createTime DESC (not updated_at)
    // Note: Inventory entity uses created_at field, which maps to createTime in response
    const result = await this.paginationService.paginateWithDto<Inventory>(
      this.inventoryRepository,
      query,
      additionalWhere,
      ['created_at', 'DESC'], // Sort by createTime DESC (CIC spec requirement)
      'created_at',
    );

    // Map to MCP Software format
    const software: McpSoftware[] = await this.plantToolSoftwareMapper.toCreate(
      result.list,
    );

    return {
      totalCount: result.totalCount,
      pageNum: result.pageNum,
      pageSize: result.pageSize,
      list: software,
    };
  }

  /**
   * Get single software by ID (Software-005)
   * @param id Software ID - for digitalised-tracking-system, this is machineId (equipmentId in DB)
   * @returns Software data
   */
  async getSoftwareById(id: string): Promise<McpSoftware> {
    // For digitalised-tracking-system, the ID in API is machineId (equipmentId in DB)
    // Query by equipmentId, not by inventory.id
    const inventory = await this.inventoryRepository.findOne({
      where: { equipmentId: id },
    });

    if (!inventory) {
      // Return 404 Not Found for non-existent resources (CIC spec)
      throw new NotFoundException(
        `Digitalized tracking software with machineId ${id} not found`,
      );
    }

    const [software] = await this.plantToolSoftwareMapper.toCreate([inventory]);

    return software;
  }
}
