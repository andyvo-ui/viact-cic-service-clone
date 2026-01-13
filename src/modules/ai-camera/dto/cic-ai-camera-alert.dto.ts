import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';
import type {
  McpAlert,
  McpAlertAdditionalProperties,
  McpAlertProperties,
} from '../../mcp/interfaces/mcp-alert.interface';
import { CicDeviceCategory } from 'src/modules/mcp/enums/device-category.enum';

export class CicAiCameraAlertDto implements McpAlert {
  @ApiProperty({ example: CicDeviceCategory.AI_MONITORING })
  @IsString()
  category4S: CicDeviceCategory;

  @ApiProperty({
    description: 'Site ID',
    example: '1693279120646',
  })
  @IsNotEmpty()
  @IsString()
  siteId: string;

  @ApiPropertyOptional({
    description: 'CIC Site ID',
    example: 4348493849,
  })
  @IsOptional()
  @IsNumber()
  cicSiteId?: number;

  @ApiPropertyOptional({
    description: 'Device Serial Number',
    example: 'ac0003a0551',
  })
  @IsOptional()
  @IsString()
  deviceSn: string;

  @ApiProperty({
    description: 'Push Time (ISO string)',
    example: '2025-04-21T15:41:43+08:00',
  })
  @IsNotEmpty()
  @IsString()
  pushAt: string;

  @ApiProperty({
    description: 'Alert Properties',
  })
  @IsObject()
  alertProperties: McpAlertProperties;

  @ApiPropertyOptional({
    description: 'Additional Properties (metadata, image, etc.)',
  })
  @IsOptional()
  @IsObject()
  additionalProperties?: McpAlertAdditionalProperties;
}
