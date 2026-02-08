import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { MissingParamException } from '../../../common/exceptions/missing-param.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { PaginationService } from '../../../common/services/pagination.service';
import { Permit } from '../entities/permit.entity';
import { PermitSoftwareMapper } from '../mappers/permit-software.mapper';
import { QuerySoftwareDto } from '../../software/dto/query-software.dto';
import { SoftwareFetchService } from '../../software/software-fetch.service';
import type { McpSoftware } from '../../mcp/interfaces/mcp-software.interface';
import { numberToStringBidirectional } from '../../../common/utils/string-hash.util';
import { CompanyService } from 'src/modules/company/services/company.service';

/**
 * Service for pulling permit data through the Software API
 * Implements SoftwareFetchService interface to provide unified software data access
 * Maps Permit entities to MCP Software format for CIC integration
 */
@Injectable()
export class PermitPullService implements SoftwareFetchService {
  private readonly logger = new Logger(PermitPullService.name);

  constructor(
    @InjectModel(Permit)
    private readonly permitRepo: typeof Permit,
    private readonly paginationService: PaginationService,
    private readonly permitSoftwareMapper: PermitSoftwareMapper,
    private readonly companyService: CompanyService,
  ) {}

  /**
   * Get paginated list of permits as software
   * Implements Software-004 API endpoint
   * @param query Query parameters including siteId/cicSiteId, time range, pagination
   * @returns Paginated list of permits in McpSoftware format
   */
  async getSoftwares(query: QuerySoftwareDto): Promise<{
    totalCount: number;
    pageNum: number;
    pageSize: number;
    list: McpSoftware[];
  }> {
    // Build where clause for filtering
    const additionalWhere: Record<string, unknown> = {};

    // Handle site ID filtering (siteId or cicSiteId required)
    if (query.siteId) {
      additionalWhere.company_code = query.siteId;
    } else if (query.cicSiteId) {
      // Convert cicSiteId to company_code using bidirectional hash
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

    // Handle time range filtering on created_at
    if (query.startTime || query.endTime) {
      const timeFilter: Record<string, unknown> = {};
      if (query.startTime) {
        timeFilter[Op.gte as any as string] = new Date(query.startTime);
      }
      if (query.endTime) {
        timeFilter[Op.lte as any as string] = new Date(query.endTime);
      }
      additionalWhere.created_at = timeFilter;
    }

    // Use PaginationService for consistent pagination handling
    // CIC spec: Sort by createTime DESC (mapped from created_at)
    const pagination = await this.paginationService.paginateWithDto<Permit>(
      this.permitRepo,
      query,
      additionalWhere,
      ['created_at', 'DESC'], // CIC spec: Sort by createTime DESC
      'created_at', // Cursor field for pagination
    );

    // Transform Permit entities to McpSoftware format
    const list: McpSoftware[] = await this.permitSoftwareMapper.toCreate(
      pagination.list,
    );

    return {
      totalCount: pagination.totalCount,
      pageNum: pagination.pageNum,
      pageSize: pagination.pageSize,
      list,
    };
  }

  /**
   * Get single permit by ID as software
   * Implements Software-005 API endpoint
   * @param id Permit pId (business key)
   * @returns Single permit in McpSoftware format
   * @throws BadRequestException if permit not found
   */
  async getSoftwareById(id: string): Promise<McpSoftware> {
    // Find permit by business key (pId)
    const permit = await this.permitRepo.findOne({
      where: { pId: id },
    });

    if (!permit) {
      // CIC spec: Not found → 40400
      throw new NotFoundException(`Permit ${id} not found`);
    }

    // Transform to McpSoftware format
    const [mappedSoftware] = await this.permitSoftwareMapper.toCreate(permit);
    return mappedSoftware;
  }
}
