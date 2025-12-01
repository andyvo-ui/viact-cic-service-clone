import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsDate,
} from 'class-validator';
import { plainToInstance, Transform } from 'class-transformer';
import { PermitUser } from '../entities/permit_user.entity';
import { stringToNumberBidirectional } from '../../../common/utils/string-hash.util';
import { PermitLog } from '../entities/permit_log.entity';
import { getPermitAlertMessage } from '../util';
import { CicPermitAlertLevel } from '../cic.interface';

export interface ICicPermitAlertNotifyRecipient {
  StaffID: string;
  name: string;
  phone?: string;
}

export class CicPermitAlertMetadataDto {
  @ApiPropertyOptional({
    description: 'Notify Recipient',
    example: {
      name: 'Mike',
      phone: '65460369',
    },
  })
  @IsOptional()
  @IsObject()
  notifyRecipient?: ICicPermitAlertNotifyRecipient;
}

export class CicPermitAlertDto {
  @ApiProperty({
    description: 'Site ID, either cicSiteId or siteId is required',
    example: '1693279120646',
  })
  @IsNotEmpty()
  @IsString()
  siteId: string;

  @ApiProperty({
    description: 'CIC Site ID, either cicSiteId or siteId is required',
    example: 43438493849,
  })
  @IsNotEmpty()
  @IsNumber()
  cicSiteId: number;

  @ApiProperty({
    description: 'Push Time (ISO 8601)',
    example: '2025-01-10T00:00:01+08:00',
  })
  @IsNotEmpty()
  @IsDate()
  @Transform(({ value }) => new Date(value as string))
  pushTime: Date;

  @ApiProperty({
    description: 'CIC Permit ID',
    example: '8403438443',
  })
  @IsNotEmpty()
  @IsString()
  epermitId: string;

  @ApiProperty({
    description: 'Expire Time (ISO 8601)',
    example: '2025-01-10T00:00:01+08:00',
  })
  @IsNotEmpty()
  @IsDate()
  @Transform(({ value }) => new Date(value as string))
  expirationTime: Date;

  @ApiProperty({
    description: 'Alert Type',
    example: '30284930284',
  })
  @IsNotEmpty()
  @IsString()
  alertId: string;

  @ApiProperty({
    description: 'Alert Level',
    enum: [0, 1, 2], // 0: Notification, 1: Major, 2: Critical
    example: 0,
  })
  @IsNotEmpty()
  @IsNumber()
  alertLevel: number;

  @ApiProperty({
    description: 'Alert Message',
    example: {
      'en-HK': 'smoking behaviour',
      'zh-HK': '抽烟行爲',
      'zh-CN': '抽烟行为',
    },
  })
  @IsNotEmpty()
  @IsObject()
  alertMessage: Record<string, string>;

  @ApiProperty({
    description: 'Alert Time (ISO 8601)',
    example: '2025-01-03T10:19:32+08:00',
  })
  @IsNotEmpty()
  @IsDate()
  @Transform(({ value }) => new Date(value as string))
  alertTime: Date;

  @ApiPropertyOptional({
    description: 'Metadata',
  })
  @IsOptional()
  @IsObject()
  metadata?: CicPermitAlertMetadataDto;

  static fromEntity(entity: PermitLog): CicPermitAlertDto {
    return plainToInstance(CicPermitAlertDto, {
      siteId: entity.permit?.company_code,
      cicSiteId: stringToNumberBidirectional(entity.permit?.company_code ?? ''),
      pushTime: new Date(entity.timestamps),
      epermitId: entity.permit?.pId,
      expirationTime: entity.permit?.valid_end_time,
      alertId: entity.id,
      alertLevel: CicPermitAlertLevel.NOTIFICATION, // Default value, no data yet
      alertMessage: getPermitAlertMessage(entity),
      alertTime: new Date(entity.timestamps),
      // metadata: CicPermitAlertMetadataDto.fromEntity(entity),
    });
  }
}
