import { Controller, Get, Query, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { GasSensorsService } from './services/gas-sensors.service';
import { QueryDevicesDto } from './dto/query-devices.dto';
import { DeviceResponseDto } from './dto/device-response.dto';
import { QueryMeasurementsDto } from './dto/query-measurements.dto';
import { QueryAlertsDto } from './dto/query-alerts.dto';
import { TransformerService } from '../../common/services/transformer.service';
import { BaseController } from '../../common/controllers/base.controller';

@ApiTags('Confined Space (Gas Sensor)')
@Controller('api/v1.0.0/measurementTypes/Confined_Space')
export class GasSensorsController extends BaseController {
  private readonly logger = new Logger(GasSensorsController.name);

  constructor(
    private readonly gasSensorsService: GasSensorsService,
    transformerService: TransformerService,
  ) {
    super(transformerService);
  }

  @Get('devices')
  @ApiOperation({
    summary: 'Query devices data (optional)',
    description: 'HW-GD-006 Query devices data (optional)',
  })
  async getDevices(@Query() query: QueryDevicesDto) {
    const result = await this.gasSensorsService.findAllPaginated({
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
    description: 'HW-GD-007 Query measurements data (optional)',
  })
  async getMeasurements(@Query() query: QueryMeasurementsDto) {
    const result = await this.gasSensorsService.findAllMeasurements({
      pageNum: query.pageNum,
      pageSize: query.pageSize,
      startTime: query.startTime,
      endTime: query.endTime,
      siteId: query.siteId,
      cicSiteId: query.cicSiteId,
      deviceSn: query.deviceSn,
    });

    return {
      msg: 'success',
      data: result,
    };
  }

  @Get('alerts')
  @ApiOperation({
    summary: 'Query alerts data (optional)',
    description: 'HW-GD-008 Query alerts data (optional)',
  })
  async getAlerts(@Query() query: QueryAlertsDto) {
    const result = await this.gasSensorsService.findAllAlerts({
      pageNum: query.pageNum,
      pageSize: query.pageSize,
      startTime: query.startTime,
      endTime: query.endTime,
      siteId: query.siteId,
      cicSiteId: query.cicSiteId,
      deviceSn: query.deviceSn,
      alertType: query.alertType,
    });

    return {
      msg: 'success',
      data: result,
    };
  }
}
