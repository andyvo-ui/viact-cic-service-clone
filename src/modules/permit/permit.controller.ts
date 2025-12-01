import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { PermitService } from './permit.service';
import { Controller, Get, Param, Query, StreamableFile } from '@nestjs/common';
import { QueryCicPermitDto } from './dto/query-cic-permit.dto';
import { QueryWithSiteIdAndTimeAndPaginationDto } from '../../common/dto/pagination-query.dto';
import { QueryCicPermitAlertHandlingStatusDto } from './dto/query-cic-permit-alert-handling-status.dto';

@ApiTags(
  '20. Digitalised permit-to-work system for high risk activities (E-Permit/ePTW) APIs',
)
@Controller('api/v1.0.0/measurementTypes/E_Permit')
export class PermitController {
  constructor(private readonly permitService: PermitService) {}

  @Get('permit-pdf/:pId')
  @ApiOperation({ summary: '[EXTRA] Get permit PDF data' })
  @ApiResponse({
    status: 200,
    description: 'PDF file',
    content: {
      'application/pdf': {
        schema: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  async getPermitPdf(@Param('pId') pId: string): Promise<StreamableFile> {
    const pdfBuffer = await this.permitService.getPermitPdf(pId);
    return new StreamableFile(pdfBuffer, {
      type: 'application/pdf',
      disposition: `attachment; filename="permit-${pId}.pdf"`,
    });
  }

  @Get('getPermit')
  @ApiOperation({ summary: 'SW-PTW-005 Query E-Permit data (optional)' })
  @ApiResponse({
    status: 200,
  })
  async getPermits(@Query() query: QueryCicPermitDto) {
    return this.permitService.queryPermits(query);
  }

  @Get('alerts')
  @ApiOperation({ summary: 'SW-PTW-006 Query alerts data (optional)' })
  @ApiResponse({
    status: 200,
  })
  async queryAlerts(@Query() query: QueryWithSiteIdAndTimeAndPaginationDto) {
    return this.permitService.queryAlerts(query);
  }

  @Get('alertHandlingStatus')
  @ApiOperation({
    summary: 'SW-PTW-007 Query alert handling status (optional)',
  })
  @ApiResponse({
    status: 200,
  })
  async queryAlertHandlingStatus(
    @Query() query: QueryCicPermitAlertHandlingStatusDto,
  ) {
    return this.permitService.queryPermitAlertHandlingStatuses(query);
  }
}
