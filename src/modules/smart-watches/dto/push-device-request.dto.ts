import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsNumber,
  IsISO8601,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Worker Context DTO for push request
 */
export class PushDeviceContextDto {
  @ApiProperty({
    description: 'Worker ID',
    example: '30054722',
  })
  @IsNotEmpty()
  @IsString()
  workerID: string;

  @ApiProperty({
    description: 'Worker Name',
    example: 'jack',
  })
  @IsNotEmpty()
  @IsString()
  workerName: string;

  @ApiProperty({
    description: 'Phone number',
    example: '65460368',
  })
  @IsNotEmpty()
  @IsString()
  phone: string;

  @ApiPropertyOptional({
    description: 'Work Trade',
    example: 'Construction Worker',
  })
  @IsOptional()
  @IsString()
  workTrade?: string;

  @ApiPropertyOptional({
    description: "Worker's Contractor ID",
    example: 'CONTRACTOR001',
  })
  @IsOptional()
  @IsString()
  ContractorID?: string;

  @ApiPropertyOptional({
    description: "Worker's Contractor Name",
    example: 'ABC Construction',
  })
  @IsOptional()
  @IsString()
  ContractorName?: string;

  @ApiPropertyOptional({
    description: "Worker's gender",
    example: 'Male',
  })
  @IsOptional()
  @IsString()
  Gender?: string;

  @ApiPropertyOptional({
    description: "Worker's Age",
    example: '35',
  })
  @IsOptional()
  @IsString()
  Age?: string;
}

/**
 * Push Device Request DTO
 * Format for pushing devices data to CMP vendor API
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
    example: 438493849,
    type: Number,
  })
  @IsOptional()
  @IsNumber()
  cicSiteId?: number;

  @ApiProperty({
    description: 'Device SN',
    example: 'SN-8655078237',
  })
  @IsNotEmpty()
  @IsString()
  deviceSn: string;

  @ApiProperty({
    description: 'Device Name',
    example: 'watch 001',
  })
  @IsNotEmpty()
  @IsString()
  deviceName: string;

  @ApiProperty({
    description: 'Push Time (ISO 8601)',
    example: '2025-01-06T14:40:16+08:00',
  })
  @IsNotEmpty()
  @IsISO8601()
  pushTime: string;

  @ApiProperty({
    description: 'Worker Info',
    type: PushDeviceContextDto,
  })
  @IsNotEmpty()
  @ValidateNested()
  @Type(() => PushDeviceContextDto)
  context: PushDeviceContextDto;
}
