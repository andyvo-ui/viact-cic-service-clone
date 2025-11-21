import { Controller, Get, Query, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { SmartWatchesService } from './services/smart-watches.service';
import { QueryDevicesDto } from './dto/query-devices.dto';
import { DeviceResponseDto } from './dto/device-response.dto';
import { QueryMeasurementsDto } from './dto/query-measurements.dto';
import { MeasurementResponseDto } from './dto/measurement-response.dto';
import { QueryAlertsDto } from './dto/query-alerts.dto';
import { AlertResponseDto } from './dto/alert-response.dto';
import { TransformerService } from '../../common/services/transformer.service';
import { BaseController } from '../../common/controllers/base.controller';

@ApiTags('Smart Monitoring Device')
@Controller('api/v1.0.0/measurementTypes/Smart_Monitoring_Device')
export class SmartWatchesController extends BaseController {
  private readonly logger = new Logger(SmartWatchesController.name);

  constructor(
    private readonly smartWatchesService: SmartWatchesService,
    transformerService: TransformerService,
  ) {
    super(transformerService);
  }

  @Get('devices')
  @ApiOperation({
    summary: 'Query devices data (optional)',
    description: 'HW-SW-005 Query devices data (optional)',
  })
  async getDevices(@Query() query: QueryDevicesDto) {
    const result = await this.smartWatchesService.findAllPaginated({
      pageNum: query.pageNum,
      pageSize: query.pageSize,
      startTime: query.startTime,
      endTime: query.endTime,
      siteId: query.siteId,
      cicSiteId: query.cicSiteId,
      phone: query.phone,
      deviceSn: query.deviceSn,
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
    description: 'HW-SW-006 Query measurements data (optional)',
  })
  async getMeasurements(@Query() query: QueryMeasurementsDto) {
    const result = await this.smartWatchesService.findAllMeasurements({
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

  @Get('alerts')
  @ApiOperation({
    summary: 'Query worker safety alerts (optional)',
    description: 'HW-SW-007 Query worker safety alerts (optional)',
  })
  async getAlerts(@Query() query: QueryAlertsDto) {
    const result = await this.smartWatchesService.findAllAlerts({
      pageNum: query.pageNum,
      pageSize: query.pageSize,
      startTime: query.startTime,
      endTime: query.endTime,
      siteId: query.siteId,
      cicSiteId: query.cicSiteId,
      deviceSn: query.deviceSn,
      alertType: query.alertType,
    });

    return this.transformPaginationResponse(
      AlertResponseDto,
      result,
      'success',
    );
  }
}
