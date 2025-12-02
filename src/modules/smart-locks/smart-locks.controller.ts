import { Controller, Get, Query, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { SmartLocksService } from './services/smart-locks.service';
import { QueryDevicesDto } from './dto/query-devices.dto';
import { DeviceResponseDto } from './dto/device-response.dto';
import { QueryMeasurementsDto } from './dto/query-measurements.dto';
import { MeasurementResponseDto } from './dto/measurement-response.dto';
import { QueryAlertsDto } from './dto/query-alerts.dto';
import { AlertResponseDto } from './dto/alert-response.dto';
import { TransformerService } from '../../common/services/transformer.service';
import { BaseController } from '../../common/controllers/base.controller';

@ApiTags('Lock and Key')
@Controller('api/v1.0.0/measurementTypes/Lock_and_Key')
export class SmartLocksController extends BaseController {
  private readonly logger = new Logger(SmartLocksController.name);

  constructor(
    private readonly smartLocksService: SmartLocksService,
    transformerService: TransformerService,
  ) {
    super(transformerService);
  }

  @Get('devices')
  @ApiOperation({
    summary: 'Query devices data (optional)',
    description: '19.5HW-ELK-005 Query devices data (optional)',
  })
  async getDevices(@Query() query: QueryDevicesDto) {
    const result = await this.smartLocksService.findAllPaginated({
      pageNum: query.pageNum,
      pageSize: query.pageSize,
      siteId: query.siteId,
      cicSiteId: query.cicSiteId,
    });

    return this.transformPaginationResponse(
      DeviceResponseDto,
      result,
      'success',
    );
  }

  @Get('measurements')
  @ApiOperation({
    summary: 'Query measurements data (optional)',
    description: '19.6HW-ELK-006 Query measurements data (optional)',
  })
  async getMeasurements(@Query() query: QueryMeasurementsDto) {
    const result = await this.smartLocksService.findAllMeasurements({
      pageNum: query.pageNum,
      pageSize: query.pageSize,
      startTime: query.startTime,
      endTime: query.endTime,
      siteId: query.siteId,
      cicSiteId: query.cicSiteId,
      deviceSn: query.deviceSn,
    });

    return this.transformPaginationResponse(
      MeasurementResponseDto,
      result,
      'success',
    );
  }

  @Get('queryAlertsData')
  @ApiOperation({
    summary: 'Query alerts data (optional)',
    description: '19.7HW-ELK-007 Query alerts data (optional)',
  })
  async getAlerts(@Query() query: QueryAlertsDto) {
    const result = await this.smartLocksService.findAllAlerts({
      pageNum: query.pageNum,
      pageSize: query.pageSize,
      startTime: query.startTime,
      endTime: query.endTime,
      siteId: query.siteId,
      cicSiteId: query.cicSiteId,
      deviceSn: query.deviceSn,
    });

    return this.transformPaginationResponse(
      AlertResponseDto,
      result,
      'success',
    );
  }
}
