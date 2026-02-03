/* eslint-disable @typescript-eslint/no-unsafe-declaration-merging */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CicDeviceCategory } from '../../mcp/enums/device-category.enum';
import { CicSoftwareCategory } from '../../mcp/enums/software-category.enum';

export interface SpAlertUpdate {
  alertId: string;
  category4S: string;
  siteId: string;
  cicSiteId?: number;
  deviceSn: string;
  pushAt?: string;
  alertStatus: number;
  processTime?: string;
  processPerson?: string;
  processRemarks?: string;
}

export class AlertUpdatePropertiesDto {
  @ApiProperty({
    description: 'Unique alert ID',
    example: '30284930284',
  })
  @IsString()
  @IsNotEmpty()
  alertId: string;

  @ApiProperty({
    description: 'Alert status (0: Unprocessed, 1: Processing, 2: Processed)',
    example: 2,
  })
  @IsInt()
  alertStatus: number;

  @ApiPropertyOptional({
    description: 'Alert type code',
    example: 'abnormal-body-temperature',
  })
  @IsOptional()
  @IsString()
  alertType?: string;

  @ApiPropertyOptional({
    description: 'Alert level (0: Notification, 1: Major, 2: Critical)',
    example: 0,
  })
  @IsOptional()
  @IsInt()
  alertLevel?: number;

  @ApiPropertyOptional({
    description: 'Multilingual alert message',
    example: {
      'en-HK': 'Abnormal body temperature',
      'zh-HK': '異常體溫',
      'zh-CN': '异常体温',
    },
  })
  @IsOptional()
  @IsObject()
  alertMessage?: Record<string, string>;
}

export class AlertUpdateAdditionalPropertiesDto {
  @ApiPropertyOptional({
    description: 'Time the alert was processed (ISO 8601)',
    example: '2025-01-06T14:40:16+10:00',
  })
  @IsOptional()
  @IsString()
  processTime?: string;

  @ApiPropertyOptional({
    description: 'Person who processed the alert',
    example: 'AdminUser',
  })
  @IsOptional()
  @IsString()
  processPerson?: string;

  @ApiPropertyOptional({
    description: 'Processing remarks',
    example: 'This alert has been handled.',
  })
  @IsOptional()
  @IsString()
  processRemarks?: string;
}

export class AlertUpdateRequestDto {
  @ApiProperty({
    description: '4S device/software category',
    example: 'smart-monitoring-device',
    enum: [
      ...Object.values(CicDeviceCategory),
      ...Object.values(CicSoftwareCategory),
    ],
  })
  @IsString()
  @IsNotEmpty()
  category4S: string;

  @ApiProperty({
    description: 'Vendor-defined site ID',
    example: '1693279120646',
  })
  @IsString()
  @IsNotEmpty()
  siteId: string;

  @ApiPropertyOptional({
    description: 'CIC-provided site ID',
    example: 594958493849,
  })
  @IsOptional()
  @IsInt()
  cicSiteId?: number;

  @ApiProperty({
    description: 'Device serial number (encoded if applicable)',
    example: '868655077658237',
  })
  @IsString()
  @IsNotEmpty()
  deviceSn: string;

  @ApiPropertyOptional({
    description: 'Push time from CMP (ISO 8601)',
    example: '2025-01-06T14:40:16+08:00',
  })
  @IsOptional()
  @IsString()
  pushAt?: string;

  @ApiProperty({
    description: 'Alert properties to identify and update the alert',
    type: AlertUpdatePropertiesDto,
  })
  @ValidateNested()
  @Type(() => AlertUpdatePropertiesDto)
  alertProperties: AlertUpdatePropertiesDto;

  @ApiPropertyOptional({
    description: 'Additional processing information',
    type: AlertUpdateAdditionalPropertiesDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => AlertUpdateAdditionalPropertiesDto)
  additionalProperties?: AlertUpdateAdditionalPropertiesDto;
}

export class AlertUpdateRequestArrayDto {
  @ApiProperty({ type: [AlertUpdateRequestDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AlertUpdateRequestDto)
  items: AlertUpdateRequestDto[];
}

// Helper instance method to normalize payload for SP database update
export interface AlertUpdateRequestDto {
  toSPAlert(category4S: string): SpAlertUpdate;
}

AlertUpdateRequestDto.prototype.toSPAlert = function (
  this: AlertUpdateRequestDto,
  category4S: string,
): SpAlertUpdate {
  return {
    alertId: this.alertProperties.alertId,
    category4S,
    siteId: this.siteId,
    cicSiteId: this.cicSiteId,
    deviceSn: this.deviceSn,
    pushAt: this.pushAt,
    alertStatus: this.alertProperties.alertStatus,
    processTime: this.additionalProperties?.processTime,
    processPerson: this.additionalProperties?.processPerson,
    processRemarks: this.additionalProperties?.processRemarks,
  };
};
