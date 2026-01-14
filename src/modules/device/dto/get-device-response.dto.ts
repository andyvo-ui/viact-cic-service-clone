import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { Type } from 'class-transformer';
import { ApiResponse } from 'src/common/interceptors/transform.interceptor';

export class DevicePropertiesDto {
  @ApiProperty({
    description: 'Device serial number',
    example: 'SN-8655078237',
  })
  deviceSn: string;

  @ApiPropertyOptional({ description: 'Device name', example: 'Watch 001' })
  deviceName?: string;

  @ApiPropertyOptional({
    description: 'Connection URI / stream URL / endpoint',
    example: 'rtsp://demo',
  })
  connectionUri?: string;

  @ApiPropertyOptional({
    description: 'Location description or text address',
    example: 'Block 2, 3/F',
  })
  location?: string;

  @ApiPropertyOptional({
    description:
      'Lock type (1: WiFi, 2: Bluetooth, 3: 4G, 4: LoRa, 5: Other / default)',
    example: 5,
  })
  lockType?: number;

  @ApiPropertyOptional({
    description: 'Device status (blnState). 1: Binding, 2: Disabled, 3: Idle',
    example: 3,
  })
  blnState?: number;

  @ApiPropertyOptional({
    description: 'Location type (1: GPS, 2: Floor plan)',
    example: 1,
  })
  locationType?: number;

  @ApiPropertyOptional({ description: 'Longitude', example: '114.1694' })
  longitude?: string;

  @ApiPropertyOptional({ description: 'Latitude', example: '22.3193' })
  latitude?: string;

  @ApiPropertyOptional({ description: 'Remarks', example: 'North tower entry' })
  remarks?: string;

  @ApiPropertyOptional({
    description: 'Additional location description',
    example: 'Near lift lobby',
  })
  locationDesc?: string;
}

export class WorkerDto {
  @ApiPropertyOptional({ description: 'Worker ID', example: '30054722' })
  workerId?: string;

  @ApiPropertyOptional({ description: 'Worker name', example: 'Tom' })
  workerName?: string;

  @ApiPropertyOptional({ description: 'Contact phone', example: '65460363' })
  phone?: string;
}

export class DeviceDto {
  @ApiProperty({ enum: CicDeviceCategory })
  category4S: CicDeviceCategory;

  @ApiProperty({ description: 'Vendor site ID', example: '1693279120646' })
  siteId: string;

  @ApiPropertyOptional({ description: 'CIC site ID', example: 123456 })
  cicSiteId?: number;

  @ApiProperty({
    description: 'Push timestamp in ISO 8601 format with timezone',
    example: '2025-01-06T14:40:16+08:00',
  })
  pushAt: string;

  @ApiProperty({ type: DevicePropertiesDto })
  @Type(() => DevicePropertiesDto)
  deviceProperties: DevicePropertiesDto;

  @ApiPropertyOptional({ type: WorkerDto })
  @Type(() => WorkerDto)
  worker?: WorkerDto;
}

export class GetDeviceResponseDto implements ApiResponse<DeviceDto> {
  @ApiProperty({ type: DeviceDto })
  declare data: DeviceDto;

  @ApiProperty({ description: 'Message', type: String })
  declare msg: string;

  @ApiProperty({ description: 'Code', type: Number })
  declare code: number;
}
