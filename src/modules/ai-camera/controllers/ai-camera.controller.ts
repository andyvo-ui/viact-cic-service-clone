import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { AiMonitoringService } from '../services/ai-camera.service';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CicAiCameraDto } from '../dto/cic-ai-camera.dto';
import { QueryAiCamerasDto } from '../dto/query-ai-cameras.dto';
import { PaginationResponseDto } from '../../../common/dto/pagination-response.dto';
import { CicAiCameraMeasurementDto } from '../dto/cic-ai-camera-measurement.dto';
import { QueryAiCameraMeasurementsDto } from '../dto/query-ai-camera-measurements.dto';
import { CicAiCameraAlertDto } from '../dto/cic-ai-camera-alert.dto';
import { QueryWithSiteIdAndTimeAndPaginationDto } from '../../../common/dto/pagination-query.dto';
import { CicAiCameraAlertVideoDto } from '../dto/cic-ai-camera-alert-video.dto';
import { QueryAiCameraAlertVideosDto } from '../dto/query-ai-camera-alert-videos.dto';
import { CicAiCameraAlertLicensePlateDto } from '../dto/cic-ai-camera-alert-license-plate.dto';
import { QueryAiCameraAlertHandlingStatusDto } from '../dto/query-ai-camera-alert-handling-status.dto';
import { CicAiCameraAlertHandlingStatusDto } from '../dto/cic-ai-camera-alert-handling-status.dto';

@ApiTags('17. AI Monitoring APIs')
@Controller('api/v1.0.0/measurementTypes/AI_Monitoring')
export class AiMonitoringController {
  constructor(private readonly aiMonitoringService: AiMonitoringService) {}

  // @Post('devices')
  // @ApiOperation({ summary: 'HW-AC-001 Push devices data' })
  // @ApiBody({ type: [CicAiCameraDto] })
  // @ApiResponse({
  //   status: 200,
  //   description: 'AI monitoring asserted successfully',
  // })
  // @ApiResponse({ status: 400, description: 'Bad request' })
  // assertMany(@Body() cicAiDevicesDto: CicAiCameraDto[]) {
  //   return this.aiMonitoringService.assertAiCameras(cicAiDevicesDto);
  // }

  // @Post('measurements')
  // @ApiOperation({ summary: 'HW-AC-002 Push measurements data' })
  // @ApiBody({ type: [CicAiCameraMeasurementDto] })
  // @ApiResponse({
  //   status: 200,
  //   description: 'Measurements pushed successfully',
  // })
  // @ApiResponse({ status: 400, description: 'Bad request' })
  // pushMeasurements(@Body() cicAiMeasurementsDto: CicAiCameraMeasurementDto[]) {
  //   return this.aiMonitoringService.insertAiCameraMeasurements(
  //     cicAiMeasurementsDto,
  //   );
  // }

  // @Post('alerts')
  // @ApiOperation({ summary: 'HW-AC-003 Push alerts data' })
  // @ApiBody({ type: [CicAiCameraMeasurementDto] })
  // @ApiResponse({
  //   status: 200,
  //   description: 'Measurements pushed successfully',
  // })
  // @ApiResponse({ status: 400, description: 'Bad request' })
  // pushAlerts(@Body() cicAiAlertsDto: CicAiCameraAlertDto[]) {
  //   return this.aiMonitoringService.insertAiCameraAlerts(cicAiAlertsDto);
  // }

  // @Post('alertMedias')
  // @ApiOperation({ summary: 'HW-AC-004 Push alert videos data' })
  // @ApiBody({ type: [CicAiCameraAlertVideoDto] })
  // @ApiResponse({
  //   status: 200,
  //   description: 'Alert videos pushed successfully',
  // })
  // @ApiResponse({ status: 400, description: 'Bad request' })
  // pushAlertVideos(@Body() cicAiAlertVideosDto: CicAiCameraAlertVideoDto[]) {
  //   return this.aiMonitoringService.insertAiCameraAlertVideos(
  //     cicAiAlertVideosDto,
  //   );
  // }

  // @Post('licensePlate')
  // @ApiOperation({ summary: 'HW-AC-005 Push license plate' })
  // @ApiBody({ type: [CicAiCameraAlertLicensePlateDto] })
  // @ApiResponse({
  //   status: 200,
  //   description: 'License plate pushed successfully',
  // })
  // @ApiResponse({ status: 400, description: 'Bad request' })
  // pushLicensePlate(
  //   @Body() cicAiAlertLicensePlateDto: CicAiCameraAlertLicensePlateDto[],
  // ) {
  //   return this.aiMonitoringService.insertAiCameraAlertLicensePlate(
  //     cicAiAlertLicensePlateDto,
  //   );
  // }

  // @Post('alertsHandlingStatus')
  // @ApiOperation({ summary: 'HW-AC-006 Push alert handling status' })
  // @ApiBody({ type: [CicAiCameraAlertHandlingStatusDto] })
  // @ApiResponse({
  //   status: 200,
  //   description: 'Alert handling status pushed successfully',
  // })
  // @ApiResponse({ status: 400, description: 'Bad request' })
  // pushAlertHandlingStatus(
  //   @Body() cicAiAlertHandlingStatusDto: CicAiCameraAlertHandlingStatusDto[],
  // ) {
  //   return this.aiMonitoringService.insertAiCameraAlertHandlingStatus(
  //     cicAiAlertHandlingStatusDto,
  //   );
  // }

  @Get('AiDeviceList')
  @ApiOperation({ summary: 'HW-AC-007 Query devices data' })
  queryDevices(
    @Query() query: QueryAiCamerasDto,
  ): Promise<PaginationResponseDto<CicAiCameraDto>> {
    return this.aiMonitoringService.queryAiCameras(query);
  }

  @Get('measurements')
  @ApiOperation({
    summary: 'HW-AC-008 Query measurements data (Note: No data)',
  })
  queryDeviceMeasurements(
    @Query() query: QueryAiCameraMeasurementsDto,
  ): Promise<PaginationResponseDto<CicAiCameraMeasurementDto>> {
    return this.aiMonitoringService.queryAiCameraMeasurements(query);
  }

  @Get('alerts')
  @ApiOperation({ summary: 'HW-AC-009 Query alerts data' })
  queryAlerts(
    @Query() query: QueryWithSiteIdAndTimeAndPaginationDto,
  ): Promise<PaginationResponseDto<CicAiCameraAlertDto>> {
    return this.aiMonitoringService.queryAiCameraAlerts(query);
  }

  @Get('alertsHandlingStatus')
  @ApiOperation({
    summary: 'HW-AC-010 Query alert handling status (Note: No data)',
  })
  queryAlertHandlingStatus(
    @Query() query: QueryAiCameraAlertHandlingStatusDto,
  ): Promise<PaginationResponseDto<CicAiCameraAlertHandlingStatusDto>> {
    return this.aiMonitoringService.queryAiCameraAlertHandlingStatus(query);
  }

  @Get('queryalertVideo')
  @ApiOperation({ summary: 'HW-AC-011 Query alert video data' })
  queryAlertVideos(
    @Query() query: QueryAiCameraAlertVideosDto,
  ): Promise<PaginationResponseDto<CicAiCameraAlertVideoDto>> {
    return this.aiMonitoringService.queryAiCameraAlertVideos(query);
  }
}
