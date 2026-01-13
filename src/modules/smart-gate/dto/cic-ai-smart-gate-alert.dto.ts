import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  McpAlert,
  McpAlertProperties,
} from 'src/modules/mcp/interfaces/mcp-alert.interface';
import { CicDeviceCategory } from 'src/modules/mcp/enums/device-category.enum';
import { McpAlertMessage } from 'src/modules/mcp/interfaces/mcp-alert-message.interface';

export class CicSmartGateAlertMessage implements McpAlertMessage {
  @ApiPropertyOptional({
    description: 'Alert Message in English (Hong Kong)',
    example: 'Low battery power',
  })
  'en-HK': string;

  @ApiPropertyOptional({
    description: 'Alert Message in Traditional Chinese (Hong Kong)',
    example: 'Low battery power',
  })
  'zh-HK': string;

  @ApiPropertyOptional({
    description: 'Alert Message in Simplified Chinese (China)',
    example: 'Low battery power',
  })
  'zh-CN': string;
}

export class CicSmartGateAlertProperties implements McpAlertProperties {
  @ApiProperty({
    description: 'Alert ID',
    example: '1234567890',
  })
  alertId: string;

  @ApiProperty({
    description: 'Alert Type',
    example: '1234567890',
  })
  alertType: string;

  @ApiProperty({
    description: 'Alert Level',
  })
  alertLevel: number;

  @ApiProperty({
    description: 'Alert Status',
  })
  alertStatus: number;

  @ApiProperty({
    description: 'Alert Message',
  })
  alertMessage: CicSmartGateAlertMessage;

  @ApiProperty({
    description: 'Alert Time',
  })
  alertTime: string;

  @ApiPropertyOptional({
    description: 'Alert Num',
    example: 1234567890,
  })
  alertNum?: number;
}

export class CicSmartGateAlertDto implements Omit<McpAlert, 'deviceSn'> {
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

  @ApiProperty({
    description: 'Alert Properties',
  })
  alertProperties: CicSmartGateAlertProperties;
}
