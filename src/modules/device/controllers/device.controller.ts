import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { BaseController } from '../../../common/controllers/base.controller';
import { TransformerService } from '../../../common/services/transformer.service';
import { DeviceService } from '../services/device.service';
import {
  DeviceDto,
  GetDeviceResponseDto,
  withDefaultMachineProperties,
} from '../dto/get-device-response.dto';
import { QueryDevicesDto } from '../dto/device-query.dto';
import { ListDeviceResponseDto } from '../dto/list-device-response.dto';
import { UmsAuthGuard } from '../../auth/guards/ums-auth.guard';
import { Auth } from 'src/modules/auth/decorators/auth.decorator';
import { GetMcpClient } from 'src/modules/auth/decorators/get-mcp-client.decorator';
import type { McpClient } from 'src/modules/auth/decorators/get-mcp-client.decorator';

@ApiTags('Device Pull APIs')
@UseGuards(UmsAuthGuard)
@Controller('api/v1')
export class DeviceController extends BaseController {
  constructor(
    private readonly deviceService: DeviceService,
    transformerService: TransformerService,
  ) {
    super(transformerService);
  }

  @Auth(['device:read'])
  @Get('devices')
  @ApiOperation({
    summary: 'Device-004: Query 4S IoT devices',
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
  @ApiResponse({
    status: 200,
    description: 'Device retrieved successfully',
    type: ListDeviceResponseDto,
  })
  async getDevices(
    @Query() query: QueryDevicesDto,
    @GetMcpClient() mcpClient: McpClient,
  ) {
    this.checkQuerySitePermissionAndThrowException(query, mcpClient);
    const result = await this.deviceService.getDevices(query);
    const normalized = {
      ...result,
      list: result.list.map((device) => withDefaultMachineProperties(device)),
    };
    return this.transformPaginationResponse(DeviceDto, normalized, 'success');
  }

  @Auth(['device:read'])
  @Get('devices/:deviceSn')
  @ApiOperation({
    summary: 'Device-005: Query 4S IoT device by SN',
  })
  @ApiResponse({
    status: 200,
    description: 'Device retrieved successfully',
    type: GetDeviceResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Device not found',
  })
  async getDevice(
    @Param('deviceSn') deviceSn: string,
    @GetMcpClient() mcpClient: McpClient,
  ) {
    const result = await this.deviceService.getDeviceBySn(
      deviceSn,
      mcpClient.siteId,
    );
    const normalized = withDefaultMachineProperties(result);
    return this.transformResponse(DeviceDto, normalized, 'success');
  }
}
