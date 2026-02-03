import { BadRequestException, Injectable } from '@nestjs/common';
import { CicSoftwareCategory } from '../mcp/enums/software-category.enum';
import { McpSoftware } from '../mcp/interfaces/mcp-software.interface';
import { QuerySoftwareDto } from './dto/query-software.dto';
import { SoftwareFetchService } from './software-fetch.service';
import { DigitalizedTrackingPullService } from '../digitalized-tracking-system/services/digitalized-tracking-pull.service';
import { PermitPullService } from '../permit/services/permit-pull.service';
import { InvalidParamException } from '../../common/exceptions/invalid-param.exception';

/**
 * Software Service
 * Routes software queries to appropriate fetcher services based on category4S
 * Similar to DeviceService but for software-based systems
 */
@Injectable()
export class SoftwareService {
  private readonly fetcherMap: Partial<
    Record<CicSoftwareCategory, SoftwareFetchService>
  >;

  constructor(
    private readonly digitalizedTrackingFetcher: DigitalizedTrackingPullService,
    private readonly permitPullService: PermitPullService,
  ) {
    // Map software categories to their respective fetcher services
    this.fetcherMap = {
      [CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM]:
        digitalizedTrackingFetcher,
      [CicSoftwareCategory.E_PERMIT]: permitPullService,
      // Add other software types as needed:
      // [CicSoftwareCategory.VR_TRAINING]: vrTrainingFetcher,
    };
  }

  /**
   * Get paginated list of software
   * Routes to appropriate fetcher based on category4S
   * @param category4S Software category from path parameter
   * @param query Query parameters (siteId, cicSiteId, pageNum, pageSize, etc.)
   */
  async getSoftwares(
    category4S: CicSoftwareCategory,
    query: QuerySoftwareDto,
  ): Promise<{
    totalCount: number;
    pageNum: number;
    pageSize: number;
    list: McpSoftware[];
  }> {
    const fetcher = this.fetcherMap[category4S];
    if (!fetcher) {
      // CIC spec (Appendix K, Page 197): Invalid param → 10001
      throw new InvalidParamException(
        `Unsupported software category4S: ${category4S}`,
      );
    }
    return fetcher.getSoftwares(query);
  }

  /**
   * Get single software by category and ID
   * Routes to appropriate fetcher based on category4S
   */
  async getSoftwareById(
    category4S: CicSoftwareCategory,
    id: string,
  ): Promise<McpSoftware> {
    const fetcher = this.fetcherMap[category4S];
    if (!fetcher) {
      // CIC spec (Appendix K, Page 197): Invalid param → 10001
      throw new InvalidParamException(
        `Unsupported software category4S: ${category4S}`,
      );
    }
    return fetcher.getSoftwareById(id);
  }
}
