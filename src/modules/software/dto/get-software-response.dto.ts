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
 * Additional Properties DTO for Software
 */
export class SoftwareAdditionalPropertiesDto {
  @ApiPropertyOptional({
    description: 'QR Code',
    example: '2d8a0cdb-4136-4b09-b6d7-9e7926f01743',
  })
  @Expose()
  qrCode?: string | null;

  @ApiPropertyOptional({ description: 'Location Description' })
  @Expose()
  locationDesc?: string | null;

  @ApiPropertyOptional({ description: 'Remark' })
  @Expose()
  remark?: string | null;

  @ApiPropertyOptional({ description: 'Size' })
  @Expose()
  size?: string | null;

  @ApiPropertyOptional({ description: 'Operation Manual' })
  @Expose()
  operationManual?: string | null;
}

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

  // softwareProperties contains data based on category4S
  // For e-permit: contains EPermitPropertiesDto
  // For digitalised-tracking-system: contains PlantToolPropertiesDto
  // For vr-training: contains VrTrainingPropertiesDto
  @ApiProperty({
    description: 'Software properties - structure varies by category4S',
    oneOf: [
      { $ref: '#/components/schemas/EPermitPropertiesDto' },
      { $ref: '#/components/schemas/PlantToolPropertiesDto' },
      { $ref: '#/components/schemas/VrTrainingPropertiesDto' },
    ],
  })
  @Expose()
  @Transform(({ obj }: { obj?: Record<string, unknown> }) => {
    // Transform softwareProperties based on category4S
    if (!obj) {
      return obj;
    }
    const category4S = obj.category4S as CicSoftwareCategory;
    const softwareProps = obj.softwareProperties as
      | Record<string, unknown>
      | undefined;

    if (!softwareProps || typeof softwareProps !== 'object') {
      return softwareProps;
    }

    // Transform to appropriate DTO based on category4S
    switch (category4S) {
      case CicSoftwareCategory.E_PERMIT:
        return plainToInstance(EPermitPropertiesDto, softwareProps, {
          excludeExtraneousValues: true,
          enableImplicitConversion: true,
        });
      case CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM:
        return plainToInstance(PlantToolPropertiesDto, softwareProps, {
          excludeExtraneousValues: true,
          enableImplicitConversion: true,
        });
      case CicSoftwareCategory.VR_TRAINING:
        return plainToInstance(VrTrainingPropertiesDto, softwareProps, {
          excludeExtraneousValues: true,
          enableImplicitConversion: true,
        });
      default:
        return softwareProps; // Return as-is for unknown types
    }
  })
  softwareProperties:
    | EPermitPropertiesDto
    | PlantToolPropertiesDto
    | VrTrainingPropertiesDto
    | Record<string, any>;

  @ApiPropertyOptional({
    description: 'Additional properties (qrCode, locationDesc, remark, etc.)',
    type: SoftwareAdditionalPropertiesDto,
  })
  @Expose()
  @Transform(({ obj }: { obj?: Record<string, unknown> }) => {
    if (!obj || !obj.additionalProperties) {
      return obj?.additionalProperties;
    }
    return plainToInstance(
      SoftwareAdditionalPropertiesDto,
      obj.additionalProperties,
      {
        excludeExtraneousValues: true,
        enableImplicitConversion: true,
      },
    );
  })
  additionalProperties?: SoftwareAdditionalPropertiesDto;

  // Legacy fields for backward compatibility (mapped from softwareProperties)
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
    // Try epermitProperties first, fallback to softwareProperties
    const props =
      (obj.epermitProperties as Record<string, unknown> | undefined) ||
      (obj.softwareProperties as Record<string, unknown> | undefined);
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
    // Try plantToolProperties first, fallback to softwareProperties
    const props =
      (obj.plantToolProperties as Record<string, unknown> | undefined) ||
      (obj.softwareProperties as Record<string, unknown> | undefined);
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
    // Try trainingProperties first, fallback to softwareProperties
    const props =
      (obj.trainingProperties as Record<string, unknown> | undefined) ||
      (obj.softwareProperties as Record<string, unknown> | undefined);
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
