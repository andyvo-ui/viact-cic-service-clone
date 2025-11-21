import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { plainToInstance, Transform } from 'class-transformer';
import {
  IsDate,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';
import { stringToNumberBidirectional } from '../../../common/utils/string-hash.util';
import Detection from '../entities/detection.entity';
import {
  getAlertMessageFromEngine,
  getAlertMessageIdFromEngine,
} from '../constants';

export class CicAiCameraAlertNotifyRecipientDto {
  @ApiProperty({
    description: 'Staff ID',
    example: '5743763',
  })
  @IsString()
  StaffID: string;

  @ApiProperty({
    description: 'Name',
    example: 'Mike',
  })
  @IsString()
  name: string;

  @ApiProperty({
    description: 'Phone',
    example: '65460369',
  })
  @IsString()
  phone: string;

  toObject(): object {
    return {
      StaffID: this.StaffID,
      name: this.name,
      phone: this.phone,
    };
  }
}

export class CicAiCameraAlertMetadataDto {
  @ApiPropertyOptional({
    description: 'Notify Recipient',
    example: {
      StaffID: '5743763',
      name: 'Mike',
      phone: '65460369',
    },
  })
  @IsOptional()
  @IsObject()
  notifyRecipient?: CicAiCameraAlertNotifyRecipientDto;

  @ApiPropertyOptional({
    description: 'Trigger Personnel',
    example: 'Jack',
  })
  @IsOptional()
  @IsString()
  triggerPersonnel?: string;

  @ApiPropertyOptional({
    description: 'Image URL',
    example: 'https://xxxx.jpeg',
  })
  @IsOptional()
  @IsString()
  imageUrl?: string;

  toObject(): object {
    return {
      notifyRecipient: this.notifyRecipient?.toObject(),
      triggerPersonnel: this.triggerPersonnel,
      imageUrl: this.imageUrl,
    };
  }

  static fromEntity(entity: Detection): CicAiCameraAlertMetadataDto {
    return plainToInstance(CicAiCameraAlertMetadataDto, {
      imageUrl: entity.image_url,
      // notifyRecipient,
      // triggerPersonnel,
    });
  }
}

export class CicAiCameraAlertDto {
  @ApiProperty({
    description: 'Site ID',
    example: '1693279120646',
  })
  @IsNotEmpty()
  @IsString()
  siteId: string;

  @ApiProperty({
    description: 'CIC Site ID',
    example: 4348493849,
  })
  @IsNotEmpty()
  @IsNumber()
  cicSiteId: number;

  @ApiProperty({
    description: 'Device Serial Number',
    example: 'ac0003a0551',
  })
  @IsNotEmpty()
  @IsString()
  deviceSn: string;

  @ApiProperty({
    description: 'Push Time',
    example: '2025-04-21T15:41:43+08:00',
  })
  @IsNotEmpty()
  @IsDate()
  @Transform(({ value }) => new Date(value as string))
  pushTime: Date;

  @ApiProperty({
    description: 'Alert ID',
    example: '434803328403',
  })
  @IsNotEmpty()
  @IsString()
  alertId: string;

  @ApiProperty({
    description: 'Alert Level',
    example: 0,
  })
  @IsNotEmpty()
  @IsNumber()
  alertLevel: number;

  @ApiProperty({
    description: 'Alert Time',
    example: '2025-04-21T15:41:43+08:00',
  })
  @IsNotEmpty()
  @IsDate()
  @Transform(({ value }) => new Date(value as string))
  alertTime: Date;

  @ApiProperty({
    description: 'Alert Type',
    example: 4,
  })
  @IsNotEmpty()
  @IsNumber()
  alertType: number;

  @ApiProperty({
    description: 'Alert Message',
    example: {
      'en-HK': 'smoking behaviour',
      'zh-HK': '抽烟行爲',
      'zh-CN': '抽烟行为',
    },
  })
  @IsObject()
  alertMessage: Record<string, string>;

  @ApiPropertyOptional({
    description: 'Metadata',
    example: {
      remark: 'this is a AI camera 2',
      streamUrl: 'https://xxxx.flv',
      locationDesc: 'the second floor',
    },
  })
  @IsOptional()
  @IsObject()
  metadata: CicAiCameraAlertMetadataDto;

  toObject(): object {
    return {
      id: this.alertId,
      timestamp: this.alertTime,
      image_url: this.metadata.imageUrl,
      // default value
      video_url: '',
      approved: 'yes',
      engine: '',
      // ...this,
      deviceSn: this.deviceSn,
      alertLevel: this.alertLevel,
      alertType: this.alertType,
      alertMessage: this.alertMessage,
      metadata: this.metadata.toObject(),
    };
  }

  static fromEntity(entity: Detection): CicAiCameraAlertDto {
    return plainToInstance(CicAiCameraAlertDto, {
      siteId: entity.monitor?.company_code,
      cicSiteId: stringToNumberBidirectional(
        entity.monitor?.company_code ?? '',
      ),
      deviceSn: entity.monitor?.id,
      pushTime: new Date(entity.created_at),
      alertId: entity.id,
      alertTime: new Date(entity.timestamp),
      alertType: getAlertMessageIdFromEngine(entity.engine),
      alertMessage: getAlertMessageFromEngine(entity.engine),
      metadata: CicAiCameraAlertMetadataDto.fromEntity(entity),
      // default value, no data yet
      alertLevel: 0,
    });
  }
}
