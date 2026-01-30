import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { Expose, Type } from 'class-transformer';
import { ApiResponse } from 'src/common/interceptors/transform.interceptor';

export class DevicePropertiesDto {
  @ApiProperty({
    description: 'Device serial number',
    example: 'SN-8655078237',
  })
  @Expose()
  deviceSn: string;

  @ApiPropertyOptional({ description: 'Device name', example: 'Watch 001' })
  @Expose()
  deviceName?: string;

  @ApiPropertyOptional({
    description: 'Connection URI / stream URL / endpoint',
    example: 'rtsp://demo',
  })
  @Expose()
  connectionUri?: string;

  @ApiPropertyOptional({
    description: 'Location description or text address',
    example: 'Block 2, 3/F',
  })
  @Expose()
  location?: string;

  @ApiPropertyOptional({
    description:
      'Lock type (1: WiFi, 2: Bluetooth, 3: 4G, 4: LoRa, 5: Other / default)',
    example: 5,
  })
  @Expose()
  lockType?: number;

  @ApiPropertyOptional({
    description: 'Device status (blnState). 1: Binding, 2: Disabled, 3: Idle',
    example: 3,
  })
  @Expose()
  blnState?: number;

  @ApiPropertyOptional({
    description: 'Location type (1: GPS, 2: Floor plan)',
    example: 1,
  })
  @Expose()
  locationType?: number;

  @ApiPropertyOptional({ description: 'Longitude', example: '114.1694' })
  @Expose()
  longitude?: string;

  @ApiPropertyOptional({ description: 'Latitude', example: '22.3193' })
  @Expose()
  latitude?: string;

  @ApiPropertyOptional({ description: 'Remarks', example: 'North tower entry' })
  @Expose()
  remarks?: string;

  @ApiPropertyOptional({
    description: 'Additional location description',
    example: 'Near lift lobby',
  })
  @Expose()
  locationDesc?: string;

  @ApiPropertyOptional({
    description: 'Timestamp of device expiration (ISO 8601)',
    example: '1970-01-01T00:00:00Z',
  })
  @Expose()
  expirationTime?: string;

  @ApiPropertyOptional({
    description: 'Type of coupler (1: 兩分, 2: 七仔, 3: 吊繩)',
    example: 0,
  })
  @Expose()
  deviceType?: number;

  @ApiPropertyOptional({
    description: 'Direction of the device',
    example: 'N/A',
  })
  @Expose()
  direction?: string;
}

export class AdditionalPropertiesDto {
  @ApiPropertyOptional({
    description: 'Description of device location',
    example: 'North side scaffold',
  })
  @Expose()
  locationDesc?: string;

  @ApiPropertyOptional({
    description: 'Additional remarks about the coupler',
    example: 'In good condition',
  })
  @Expose()
  remark?: string;
}

export class WorkerDto {
  @ApiPropertyOptional({ description: 'Worker ID', example: '30054722' })
  @Expose()
  workerId?: string;

  @ApiPropertyOptional({ description: 'Worker name', example: 'Tom' })
  @Expose()
  workerName?: string;

  @ApiPropertyOptional({ description: 'Contact phone', example: '65460363' })
  @Expose()
  phone?: string;
}

export class DeviceDto {
  @ApiProperty({ enum: CicDeviceCategory })
  @Expose()
  category4S: CicDeviceCategory;

  @ApiProperty({ description: 'Vendor site ID', example: '1693279120646' })
  @Expose()
  siteId: string;

  @ApiPropertyOptional({ description: 'CIC site ID', example: 123456 })
  @Expose()
  cicSiteId?: number;

  @ApiProperty({
    description: 'Push timestamp in ISO 8601 format with timezone',
    example: '2025-01-06T14:40:16+08:00',
  })
  @Expose()
  pushAt: string;

  @ApiProperty({ type: DevicePropertiesDto })
  @Expose()
  @Type(() => DevicePropertiesDto)
  deviceProperties: DevicePropertiesDto;

  @ApiPropertyOptional({ type: AdditionalPropertiesDto })
  @Expose()
  @Type(() => AdditionalPropertiesDto)
  additionalProperties?: AdditionalPropertiesDto;

  @ApiPropertyOptional({ type: WorkerDto })
  @Expose()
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
