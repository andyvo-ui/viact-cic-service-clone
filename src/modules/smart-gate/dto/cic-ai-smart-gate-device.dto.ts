import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  McpDevice,
  McpDeviceProperties,
} from 'src/modules/mcp/interfaces/mcp-device.interface';
import { CicDeviceCategory } from 'src/modules/mcp/enums/device-category.enum';

export class CicAiSmartGateDeviceProperties implements McpDeviceProperties {
  @ApiProperty({
    description: 'Device Serial Number',
    example: 'ac0003a0551',
  })
  deviceSn: string;

  @ApiPropertyOptional({
    description: 'Device Name',
    example: 'ADT45',
  })
  deviceName?: string;

  @ApiPropertyOptional({
    description: 'Lock Type',
    example: 5,
  })
  lockType?: number;

  @ApiPropertyOptional({
    description: 'Location Type',
    example: 1,
  })
  locationType?: number;

  @ApiPropertyOptional({
    description: 'Bln State',
    example: 1,
  })
  blnState?: number;

  @ApiPropertyOptional({
    description: 'Longitude',
    example: '114.188017',
  })
  longitude?: string;

  @ApiPropertyOptional({
    description: 'Latitude',
    example: '22.302717',
  })
  latitude?: string;

  @ApiPropertyOptional({
    description: 'Location Description',
    example: 'the second floor',
  })
  locationDesc?: string;

  @ApiPropertyOptional({
    description: 'Remarks',
    example: 'this is a smart gate',
  })
  remarks?: string;

  @ApiPropertyOptional({
    description: 'Location URL',
    example: 'https://xxxx.flv',
  })
  locationUrl?: string;

  @ApiPropertyOptional({
    description: 'Plan X',
    example: '100',
  })
  planX?: string;

  @ApiPropertyOptional({
    description: 'Plan Y',
    example: '100',
  })
  planY?: string;
}

export class CicAiSmartGateDto implements Omit<McpDevice, 'deviceSn'> {
  @ApiProperty({
    description: 'Category 4S',
    example: CicDeviceCategory.LOCK_KEY,
  })
  category4S: CicDeviceCategory;

  @ApiProperty({
    description: 'Site ID',
    example: '1693279120646',
  })
  siteId: string;

  @ApiPropertyOptional({
    description: 'CIC Site ID',
    example: 4348493849,
  })
  cicSiteId?: number;

  @ApiProperty({
    description: 'Push At',
    example: '2025-04-21T15:41:43+08:00',
  })
  pushAt: string;

  @ApiPropertyOptional({
    description: 'Device Properties',
    example: {
      deviceSn: 'ac0003a0551',
      deviceName: 'ADT45',
      lockType: 5,
      locationType: 1,
      blnState: 1,
      longitude: '114.188017',
      latitude: '22.302717',
    },
  })
  deviceProperties: CicAiSmartGateDeviceProperties;
}
