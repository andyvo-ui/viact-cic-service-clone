import {
  Controller,
  ForbiddenException,
  Get,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { BaseController } from '../../common/controllers/base.controller';
import { TransformerService } from '../../common/services/transformer.service';
import { SoftwareService } from './software.service';
import { QuerySoftwareDto } from './dto/query-software.dto';
import {
  SoftwareDto,
  GetSoftwareResponseDto,
} from './dto/get-software-response.dto';
import { ListSoftwareResponseDto } from './dto/list-software-response.dto';
import { CicSoftwareCategory } from '../mcp/enums/software-category.enum';
import { UmsAuthGuard } from '../auth/guards/ums-auth.guard';
import { GetMcpClient } from '../auth/decorators/get-mcp-client.decorator';
import type { McpClient } from 'src/modules/auth/decorators/get-mcp-client.decorator';

/**
 * Software Controller
 * Based on CIC SSSS API Software-004 and Software-005
 * Handles Pull API for querying software data
 */
@ApiTags('Software Pull APIs')
@UseGuards(UmsAuthGuard)
@Controller('api/v1/software')
export class SoftwareController extends BaseController {
  constructor(
    private readonly softwareService: SoftwareService,
    transformerService: TransformerService,
  ) {
    super(transformerService);
  }

  /**
   * Software-004: Query software data
   * GET /api/v1/software/{category4S}
   */
  @Get(':category4S')
  @ApiOperation({
    summary: 'Software-004: Query software related data',
    description:
      'Returns a paginated list of software records for a given site and Category 4S type',
  })
  @ApiResponse({
    status: 200,
    description: 'Software list retrieved successfully',
    type: ListSoftwareResponseDto,
  })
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
  async getSoftwares(
    @Param('category4S') category4S: string,
    @Query() query: QuerySoftwareDto,
    @GetMcpClient() mcpClient: McpClient,
  ) {
    this.checkQuerySitePermissionAndThrowException(query, mcpClient);
    const result = await this.softwareService.getSoftwares(
      category4S as CicSoftwareCategory,
      query,
    );
    return this.transformPaginationResponse(SoftwareDto, result, 'success');
  }

  /**
   * Software-005: Query software properties by ID
   * GET /api/v1/software/{category4S}/{id}
   */
  @Get(':category4S/:id')
  @ApiOperation({
    summary: 'Software-005: Query software properties by ID',
    description:
      'Returns the full details of a single software record by its ID. ' +
      'For digitalised-tracking-system: use machineId (equipmentId). ' +
      'For e-permit: use epermitId. ' +
      'For vr-training: use trainingId.',
  })
  @ApiResponse({
    status: 200,
    description: 'Software retrieved successfully',
    type: GetSoftwareResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Software not found',
  })
  async getSoftwareById(
    @Param('category4S') category4S: string,
    @Param('id') id: string,
  ) {
    const result = await this.softwareService.getSoftwareById(
      category4S as CicSoftwareCategory,
      id,
    );
    return this.transformResponse(SoftwareDto, result, 'success');
  }
}
