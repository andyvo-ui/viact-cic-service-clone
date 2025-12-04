import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsNumber,
  IsISO8601,
  IsInt,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { LocationType } from '../constants/location-type.constant';

/**
 * Metadata DTO for push device request
 * Based on CIC API specification HW-GD-001
 */
export class PushDeviceMetadataDto {
  @ApiPropertyOptional({
    description: 'Floor plan URL',
    example: 'https://xxxx.jpeg',
  })
  @IsOptional()
  @IsString()
  locationUrl?: string;

  @ApiPropertyOptional({
    description: 'Floor plan X-axis coordinate',
    example: '662',
  })
  @IsOptional()
  @IsString()
  planX?: string;

  @ApiPropertyOptional({
    description: 'Floor plan Y-axis coordinate',
    example: '342',
  })
  @IsOptional()
  @IsString()
  planY?: string;
}

/**
 * Push Device Request DTO
 * Format for pushing devices data to CMP vendor API
 * Based on CIC API specification HW-GD-001
 *
 * Mapping from gas_meter_devices table:
 * - company_code → siteId
 * - device_id → deviceSn
 * - name → deviceName
 * - alias → spaceName (or null)
 * - created_at/updated_at → pushTime
 * - object_mapping.parent_type → locationType (floor=2, null=1 for GPS)
 * - object_mapping.longitude → metadata.planX (when locationType=2)
 * - object_mapping.latitude → metadata.planY (when locationType=2)
 */
export class PushDeviceRequestDto {
  @ApiProperty({
    description: 'Site ID, either cicSiteId or siteId is required',
    example: '1693279120646',
  })
  @IsNotEmpty()
  @IsString()
  siteId: string;

  @ApiPropertyOptional({
    description: 'cicSiteId, either cicSiteId or siteId is required',
    example: 54548493849,
    type: Number,
  })
  @IsOptional()
  @IsNumber()
  cicSiteId?: number;

  @ApiProperty({
    description: 'Device SN',
    example: 'FS8162402058',
  })
  @IsNotEmpty()
  @IsString()
  deviceSn: string;

  @ApiProperty({
    description: 'Device Name',
    example: 'CEP01',
  })
  @IsNotEmpty()
  @IsString()
  deviceName: string;

  @ApiProperty({
    description: 'Space name',
    example: 'space 1',
  })
  @IsNotEmpty()
  @IsString()
  spaceName: string;

  @ApiProperty({
    description: 'Push Time (ISO 8601)',
    example: '2025-01-06T14:40:16+08:00',
  })
  @IsNotEmpty()
  @IsISO8601()
  pushTime: string;

  @ApiProperty({
    description: 'Location Type: 1=GPS positioning, 2=Floor plan positioning',
    example: 1,
    enum: LocationType,
  })
  @IsNotEmpty()
  @IsInt()
  locationType: number;

  @ApiPropertyOptional({
    description: 'Metadata containing location information',
    type: PushDeviceMetadataDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => PushDeviceMetadataDto)
  metadata?: PushDeviceMetadataDto;
}
