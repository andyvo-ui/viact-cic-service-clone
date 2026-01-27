import { QueryWithSiteIdAndTimeAndPaginationDto } from '../../../common/dto/pagination-query.dto';

/**
 * DTO for querying software data
 * Based on CIC SSSS API Software-004
 *
 * Endpoint: GET /api/v1/software/{category4S}
 */
export class QuerySoftwareDto extends QueryWithSiteIdAndTimeAndPaginationDto {}
