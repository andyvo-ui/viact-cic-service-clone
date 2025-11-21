import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import {
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';
import { Monitor } from '../entities/monitor.entity';
import { stringToNumberBidirectional } from '../../../common/utils/string-hash.util';

export class CicAiCameraMetadataDto {
  @ApiPropertyOptional({
    description: 'Remark',
    example: 'this is a AI camera 2',
  })
  @IsOptional()
  @IsString()
  remark: string;

  @ApiPropertyOptional({
    description: 'Stream URL',
    example: 'https://xxxx.flv',
  })
  @IsOptional()
  @IsString()
  streamUrl: string;

  @ApiPropertyOptional({
    description: 'Location Description',
    example: 'the second floor',
  })
  @IsOptional()
  @IsString()
  locationDesc: string;

  toObject(): object {
    return {
      remark: this.remark,
      streamUrl: this.streamUrl,
      locationDesc: this.locationDesc,
    };
  }

  static fromEntity(entity: Monitor): CicAiCameraMetadataDto {
    return plainToInstance(CicAiCameraMetadataDto, {
      remark: entity.description ?? undefined,
      streamUrl: entity.connection_uri ?? undefined,
      locationDesc: entity.location ?? undefined,
    });
  }
}

export class CicAiCameraDto {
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
    description: 'Device Name',
    example: 'ADT45',
  })
  @IsNotEmpty()
  @IsString()
  deviceName: string;

  @ApiProperty({
    description: 'Machine Type',
    example: 152,
  })
  @IsNotEmpty()
  @IsNumber()
  machineType: number;

  @ApiProperty({
    description: 'Machine ID',
    example: '139209321',
  })
  @IsNotEmpty()
  @IsString()
  machineId: string;

  @ApiProperty({
    description: 'Push Time',
    example: '2025-04-21T15:41:43+08:00',
  })
  @IsNotEmpty()
  @IsString()
  pushTime: string;

  @ApiPropertyOptional({
    description: 'Metadata',
    example: {
      remark: 'this is a AI camera 2',
      streamUrl: 'https://xxxx.flv',
      locationDesc: 'the second floor',
    },
  })
  @IsObject()
  metadata: CicAiCameraMetadataDto;

  toObject(): object {
    return {
      id: this.machineId,
      company_code: this.siteId,
      name: this.deviceName,
      sn: this.deviceSn,
      connection_uri: this.metadata.streamUrl,
      location: this.metadata.locationDesc,
      description: this.metadata.remark,
      updated_at: this.pushTime,
    };
  }

  static fromEntity(entity: Monitor): CicAiCameraDto {
    return plainToInstance(CicAiCameraDto, {
      siteId: entity.company_code,
      cicSiteId: stringToNumberBidirectional(entity.company_code),
      deviceSn: entity.id,
      deviceName: entity.name,
      machineType: 152,
      machineId: entity.id,
      pushTime: entity.updated_at,
      metadata: CicAiCameraMetadataDto.fromEntity(entity),
    });
  }
}
