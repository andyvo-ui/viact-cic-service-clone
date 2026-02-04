import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { Expose, Transform, Type } from 'class-transformer';
import { ApiResponse } from 'src/common/interceptors/transform.interceptor';
import { IsOptional, IsString } from 'class-validator';
import { formatTimestampWithTimezone } from '../../../common/utils/timestamp.util';
import type { McpDevice } from '../../mcp/interfaces/mcp-device.interface';

/** Default machineProperties when not provided (CIC 4S) */
export const DEFAULT_MACHINE_PROPERTIES: Record<string, unknown> = {
  machineId: 'N/A',
  machineType: 0,
};

/** Categories that require machineProperties (CIC 4S) */
const MACHINE_PROPERTIES_CATEGORIES: Set<string> = new Set([
  CicDeviceCategory.AI_MONITORING,
  CicDeviceCategory.TOWER_CRANE,
  CicDeviceCategory.MOBILE_PLANT_OPERATION,
]);

/**
 * Ensure device has machineProperties for CIC API when category4S is ai-monitoring, tower-crane, or mobile-plant-operation.
 */
export function withDefaultMachineProperties(device: McpDevice): McpDevice {
  if (!MACHINE_PROPERTIES_CATEGORIES.has(device.category4S)) {
    return device;
  }
  const mp = device.machineProperties;
  if (mp && typeof mp === 'object' && Object.keys(mp).length > 0) {
    return { ...device, machineProperties: mp };
  }
  return {
    ...device,
    machineProperties: { ...DEFAULT_MACHINE_PROPERTIES },
  };
}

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
    description: 'Remark',
    example: 'this is ai-monitoring',
  })
  @Expose()
  @IsString()
  @IsOptional()
  remark?: string;

  @ApiPropertyOptional({
    description: 'Stream URL',
    example: 'https://xxxx.flv',
  })
  @Expose()
  @IsString()
  @IsOptional()
  streamUrl?: string;

  @ApiPropertyOptional({
    description: 'Location Description',
    example: 'the second floor',
  })
  @Expose()
  @IsString()
  @IsOptional()
  locationDesc?: string;

  @ApiPropertyOptional({
    description: 'Location URL',
    example: 'https://xxxx.jpeg',
  })
  @Expose()
  @IsString()
  @IsOptional()
  locationUrl?: string;

  @ApiPropertyOptional({
    description: 'Plan X coordinate',
    example: '15',
  })
  @Expose()
  @IsString()
  @IsOptional()
  planX?: string;

  @ApiPropertyOptional({
    description: 'Plan Y coordinate',
    example: '30',
  })
  @Expose()
  @IsString()
  @IsOptional()
  planY?: string;

  @ApiPropertyOptional({
    description: 'Longitude',
    example: '114.123456',
  })
  @Expose()
  @IsString()
  @IsOptional()
  longitude?: string;

  @ApiPropertyOptional({
    description: 'Latitude',
    example: '22.123456',
  })
  @Expose()
  @IsString()
  @IsOptional()
  latitude?: string;

  @ApiPropertyOptional({
    description: 'QR Code',
    example: '2d8a0cdb-4136-4b09-b6d7-9e7926f01743',
  })
  @Expose()
  @IsString()
  @IsOptional()
  qrCode?: string;

  @ApiPropertyOptional({
    description: 'Size',
    example: '100x100',
  })
  @Expose()
  @IsString()
  @IsOptional()
  size?: string;

  @ApiPropertyOptional({
    description: 'Operation Manual',
    example: 'https://xxxx.pdf',
  })
  @Expose()
  @IsString()
  @IsOptional()
  operationManual?: string;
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
    description: 'Push timestamp in ISO 8601 format with timezone (CIC spec)',
    example: '2025-01-06T14:40:16+08:00',
  })
  @Expose()
  @Transform(({ value }: { value: string | Date | undefined }) => {
    const formatted = formatTimestampWithTimezone(value ?? new Date());
    return formatted ?? '';
  })
  pushAt: string;

  @ApiProperty({ type: DevicePropertiesDto })
  @Expose()
  @Type(() => DevicePropertiesDto)
  deviceProperties: DevicePropertiesDto;

  /** CIC 4S: machine properties object; default { machineId: 'N/A', machineType: 0 } when not provided */
  @ApiProperty({
    description:
      'Machine properties object (CIC 4S). Defaults to { machineId: "N/A", machineType: 0 } when not set.',
    example: { machineId: 'N/A', machineType: 0 },
  })
  @Expose()
  @Transform(({ value }: { value: Record<string, unknown> | undefined }) => {
    if (value && typeof value === 'object' && Object.keys(value).length > 0) {
      return value;
    }
    return { machineId: 'N/A', machineType: 0 };
  })
  machineProperties?: Record<string, unknown>;

  @ApiProperty({ type: AdditionalPropertiesDto })
  @Expose()
  @Type(() => AdditionalPropertiesDto)
  @IsOptional()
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
