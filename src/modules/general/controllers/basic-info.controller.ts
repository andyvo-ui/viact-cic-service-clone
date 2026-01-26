import { Controller, Get, HttpCode, HttpStatus, Query } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { GeneralService } from '../general.service';
import { OrgInfoDto, OrgInfoResponseDto } from '../dto/org-info.dto';
import { BaseController } from '../../../common/controllers/base.controller';
import { TransformerService } from '../../../common/services/transformer.service';
import { QueryWithPaginationDto } from '../../../common/dto/pagination-query.dto';

@ApiTags('Basic Info')
@Controller('api/v1/basicInfo')
export class BasicInfoController extends BaseController {
  constructor(
    private readonly generalService: GeneralService,
    transformerService: TransformerService,
  ) {
    super(transformerService);
  }

  @Get('queryOrgInfoList')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'CMP-001: Query the List of Site Information',
    description:
      'Returns a paginated list of site information including siteId, cicSiteId, coordinates, and project status.',
  })
  @ApiOkResponse({ type: OrgInfoResponseDto })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized',
  })
  @ApiResponse({
    status: 429,
    description: 'Too Many Requests',
  })
  @ApiResponse({
    status: 500,
    description: 'Internal Server Error',
  })
  async getOrgInfoList(@Query() query: QueryWithPaginationDto): Promise<{
    msg: string;
    data: OrgInfoResponseDto['data'];
  }> {
    const result = await this.generalService.getOrgInfoList(query);
    return this.transformPaginationResponse(OrgInfoDto, result, 'success');
  }
}
