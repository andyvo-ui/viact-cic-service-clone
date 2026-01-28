import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CicSoftwareCategory } from '../../mcp/enums/software-category.enum';
import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ApiResponse } from 'src/common/interceptors/transform.interceptor';
import {
  EPermitPropertiesDto,
  PlantToolPropertiesDto,
  VrTrainingPropertiesDto,
} from './software-properties.dto';

/**
 * Generic Software DTO
 * Structure varies based on category4S
 */
export class SoftwareDto {
  @ApiProperty({
    enum: CicSoftwareCategory,
    description: 'Category 4S Type Code',
  })
  @Expose()
  category4S: CicSoftwareCategory;

  @ApiProperty({ description: 'Vendor site ID', example: '1693279120646' })
  @Expose()
  siteId: string;

  @ApiPropertyOptional({ description: 'CIC site ID', example: 4338493849 })
  @Expose()
  cicSiteId?: number;

  @ApiProperty({
    description: 'Push timestamp in ISO 8601 format with timezone',
    example: '2025-01-06T14:40:16+08:00',
  })
  @Expose()
  pushAt: string;

  // E-Permit properties - only present when category4S is 'e-permit'
  @ApiPropertyOptional({
    description: 'E-Permit properties (only for e-permit category)',
    type: () => EPermitPropertiesDto,
  })
  @Expose()
  @Transform(({ obj }: { obj?: Record<string, unknown> }) => {
    if (!obj || obj.category4S !== CicSoftwareCategory.E_PERMIT) {
      return undefined;
    }
    const props = obj.epermitProperties as Record<string, unknown> | undefined;
    if (!props || typeof props !== 'object') {
      return undefined;
    }
    return plainToInstance(EPermitPropertiesDto, props, {
      excludeExtraneousValues: true,
      enableImplicitConversion: true,
    });
  })
  epermitProperties?: EPermitPropertiesDto;

  // Plant/Tool properties - only present when category4S is 'digitalised-tracking-system'
  @ApiPropertyOptional({
    description:
      'Plant/Tool properties (only for digitalised-tracking-system category)',
    type: () => PlantToolPropertiesDto,
  })
  @Expose()
  @Transform(({ obj }: { obj?: Record<string, unknown> }) => {
    if (
      !obj ||
      obj.category4S !== CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM
    ) {
      return undefined;
    }
    const props = obj.plantToolProperties as
      | Record<string, unknown>
      | undefined;
    if (!props || typeof props !== 'object') {
      return undefined;
    }
    return plainToInstance(PlantToolPropertiesDto, props, {
      excludeExtraneousValues: true,
      enableImplicitConversion: true,
    });
  })
  plantToolProperties?: PlantToolPropertiesDto;

  // VR Training properties - only present when category4S is 'vr-training'
  @ApiPropertyOptional({
    description: 'VR Training properties (only for vr-training category)',
    type: () => VrTrainingPropertiesDto,
  })
  @Expose()
  @Transform(({ obj }: { obj?: Record<string, unknown> }) => {
    if (!obj || obj.category4S !== CicSoftwareCategory.VR_TRAINING) {
      return undefined;
    }
    const props = obj.trainingProperties as Record<string, unknown> | undefined;
    if (!props || typeof props !== 'object') {
      return undefined;
    }
    return plainToInstance(VrTrainingPropertiesDto, props, {
      excludeExtraneousValues: true,
      enableImplicitConversion: true,
    });
  })
  trainingProperties?: VrTrainingPropertiesDto;
}

export class GetSoftwareResponseDto implements ApiResponse<SoftwareDto> {
  @ApiProperty({ type: SoftwareDto })
  declare data: SoftwareDto;

  @ApiProperty({ description: 'Message', type: String })
  declare msg: string;

  @ApiProperty({ description: 'Code', type: Number })
  declare code: number;
}
