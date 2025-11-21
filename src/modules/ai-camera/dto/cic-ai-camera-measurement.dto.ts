import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import {
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';
import { AiCameraMeasurement } from '../entities/ai-camera-measurement';
import { stringToNumberBidirectional } from '../../../common/utils/string-hash.util';

export class CicAiCameraMeasurementDataDto {
  @ApiProperty({
    description: 'Type',
    example: 'onlineStatus',
  })
  @IsNotEmpty()
  @IsString()
  type: string;

  @ApiProperty({
    description: 'Data Type',
    example: 'String',
  })
  @IsNotEmpty()
  @IsString()
  dataType: string;

  @ApiProperty({
    description: 'Value',
    example: 'yes',
  })
  @IsNotEmpty()
  @IsString()
  value: string;

  @ApiProperty({
    description: 'Unit',
    example: '',
  })
  @IsNotEmpty()
  @IsString()
  unit: string;

  toObject(): object {
    return {
      type: this.type,
      dataType: this.dataType,
      value: this.value,
      unit: this.unit,
    };
  }

  static fromEntity(
    entity: AiCameraMeasurement,
  ): CicAiCameraMeasurementDataDto {
    return plainToInstance(CicAiCameraMeasurementDataDto, {
      type: entity.measurement_type,
      dataType: entity.measurement_dataType,
      value: entity.measurement_value,
      unit: entity.measurement_unit,
    });
  }
}

export class CicAiCameraMeasurementMetadataDto {
  @ApiPropertyOptional({
    description: 'Coordinate System',
    example: 'WGS84',
  })
  @IsOptional()
  @IsString()
  coordinateSystem: string;

  toObject(): object {
    return {
      coordinateSystem: this.coordinateSystem,
    };
  }

  static fromEntity(
    entity: AiCameraMeasurement,
  ): CicAiCameraMeasurementMetadataDto {
    return plainToInstance(CicAiCameraMeasurementMetadataDto, {
      coordinateSystem: entity.metadata_coordinateSystem,
    });
  }
}

export class CicAiCameraMeasurementDto {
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
  @IsString()
  pushTime: string;

  @ApiPropertyOptional({
    description: 'Measurement',
    example: {
      type: 'onlineStatus',
      dataType: 'String',
      value: 'yes',
      unit: '',
    },
  })
  @IsOptional()
  @IsObject()
  measurement: CicAiCameraMeasurementDataDto;

  @ApiPropertyOptional({
    description: 'Metadata',
    example: {
      coordinateSystem: 'WGS84',
    },
  })
  @IsOptional()
  @IsObject()
  metadata: CicAiCameraMeasurementMetadataDto;

  toObject(): object {
    return {
      company_code: this.siteId,
      cicSiteId: stringToNumberBidirectional(this.siteId),
      deviceSn: this.deviceSn,
      pushTime: this.pushTime,
      measurement_type: this.measurement.type,
      measurement_dataType: this.measurement.dataType,
      measurement_value: this.measurement.value,
      measurement_unit: this.measurement.unit,
      metadata_coordinateSystem: this.metadata.coordinateSystem,
    };
  }

  static fromEntity(entity: AiCameraMeasurement): CicAiCameraMeasurementDto {
    return plainToInstance(CicAiCameraMeasurementDto, {
      siteId: entity.siteId,
      cicSiteId: entity.cicSiteId,
      deviceSn: entity.deviceSn,
      pushTime: entity.pushTime,
      measurement: CicAiCameraMeasurementDataDto.fromEntity(entity),
      metadata: CicAiCameraMeasurementMetadataDto.fromEntity(entity),
    });
  }
}
