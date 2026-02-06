import { Controller, Get, HttpCode, HttpStatus, Query } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { GeneralService } from '../general.service';
import { BaseController } from '../../../common/controllers/base.controller';
import { TransformerService } from '../../../common/services/transformer.service';
import {
  Category4SResponseDto,
  Category4SListDto,
} from '../dto/category4s.dto';
import { Auth } from 'src/modules/auth/decorators/auth.decorator';

@ApiTags('Category 4S')
@Controller('api/v1/category4s')
export class Category4SController extends BaseController {
  constructor(
    private readonly generalService: GeneralService,
    transformerService: TransformerService,
  ) {
    super(transformerService);
  }

  @Auth(['device:read'])
  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Category4S-001: List All Available 4S Categories',
    description:
      'Returns all supported 4S categories along with measurement fields for each category.',
  })
  @ApiOkResponse({ type: Category4SResponseDto })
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
  async getCategory4S(): Promise<{ msg: string; data: Category4SListDto }> {
    const result = this.generalService.getCategory4S();
    // Transform into data.list only; transformResponse will wrap with msg
    return this.transformResponse(Category4SListDto, result.data, 'success');
  }
}
