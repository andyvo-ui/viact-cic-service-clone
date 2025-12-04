import { Exclude, Expose, Transform, Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { formatTimestampWithTimezone } from '../../../common/utils/timestamp.util';
import {
  LocationType,
  mapParentTypeToLocationType,
} from '../constants/location-type.constant';

/**
 * Metadata DTO for device location information
 */
export class DeviceMetadataDto {
  @ApiPropertyOptional({
    description: 'Floor plan URL',
    example: 'https://xxxx.jpeg',
    nullable: true,
  })
  @Expose()
  locationUrl: string | null;

  @ApiPropertyOptional({
    description: 'Floor plan X-axis coordinate',
    example: '15',
    nullable: true,
  })
  @Expose()
  planX: string | null;

  @ApiPropertyOptional({
    description: 'Floor plan Y-axis coordinate',
    example: '30',
    nullable: true,
  })
  @Expose()
  planY: string | null;
}

/**
 * Device Response DTO for Gas Sensor
 * Based on CIC API specification HW-GD-006
 *
 * Mapping from GasSensor entity + ObjectMapping:
 * - company_code -> siteId
 * - device_id -> deviceSn
 * - name -> deviceName
 * - null -> spaceName (not available)
 * - created_at -> pushTime (ISO 8601 format)
 * - object_mapping.parent_type -> locationType (floor = 2, null = null)
 * - metadata.locationUrl -> null (not available)
 * - metadata.planX -> object_mapping.longitude (when parent_type = 'floor')
 * - metadata.planY -> object_mapping.latitude (when parent_type = 'floor')
 */
@Exclude()
export class DeviceResponseDto {
  @ApiProperty({
    description: 'Site ID',
    example: '1693279120646',
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: Record<string, unknown> }) =>
      (obj.company_code as string) || (obj.siteId as string) || null,
  )
  siteId: string | null;

  @ApiPropertyOptional({
    description: 'cicSiteId',
    example: 54548493849,
    nullable: true,
  })
  @Expose()
  @Transform(({ obj }: { obj: Record<string, unknown> }) => {
    return (obj.cicSiteId as number) || null;
  })
  cicSiteId: number | null;

  @ApiProperty({
    description: 'Device SN',
    example: 'FS8162402058',
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: Record<string, unknown> }) =>
      (obj.device_id as string) || (obj.deviceSn as string) || null,
  )
  deviceSn: string | null;

  @ApiProperty({
    description: 'Device Name',
    example: 'CEP01',
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: Record<string, unknown> }) =>
      (obj.name as string) || (obj.deviceName as string) || null,
  )
  deviceName: string | null;

  @ApiPropertyOptional({
    description: 'Space name',
    example: 'space 1',
    nullable: true,
  })
  @Expose()
  @Transform(({ obj }: { obj: Record<string, unknown> }) => {
    return (obj.spaceName as string) || null;
  })
  spaceName: string | null;

  @ApiProperty({
    description: 'Push Time (ISO 8601)',
    example: '2025-01-06T14:40:16+08:00',
  })
  @Expose()
  @Transform(({ obj }: { obj: Record<string, unknown> }) => {
    const value =
      (obj.created_at as Date | string) || (obj.pushTime as Date | string);
    return formatTimestampWithTimezone(value);
  })
  pushTime: string | null;

  @ApiPropertyOptional({
    description:
      'Location Type: 1 = GPS positioning, 2 = Floor plan positioning',
    example: 2,
    enum: LocationType,
    nullable: true,
  })
  @Expose()
  @Transform(({ obj }: { obj: Record<string, unknown> }) => {
    // Get parent_type from object_mapping relation
    const objectMapping = obj.object_mapping as Record<string, unknown>;
    if (objectMapping) {
      const parentType = objectMapping.parent_type as string | null | undefined;
      return mapParentTypeToLocationType(parentType);
    }
    return null;
  })
  locationType: LocationType | null;

  @ApiPropertyOptional({
    description: 'Metadata containing location information',
    type: DeviceMetadataDto,
    nullable: true,
  })
  @Expose()
  @Type(() => DeviceMetadataDto)
  @Transform(({ obj }: { obj: Record<string, unknown> }) => {
    const objectMapping = obj.object_mapping as Record<string, unknown>;

    // If no object_mapping, return null
    if (!objectMapping) {
      return null;
    }

    const parentType = objectMapping.parent_type as string | null | undefined;

    // If parent_type is 'floor', map longitude/latitude to planX/planY
    if (parentType === 'floor') {
      const longitude = objectMapping.longitude as number | null | undefined;
      const latitude = objectMapping.latitude as number | null | undefined;

      const hasLongitude = longitude !== null && longitude !== undefined;
      const hasLatitude = latitude !== null && latitude !== undefined;
      const planXValue = hasLongitude ? String(longitude) : null;
      const planYValue = hasLatitude ? String(latitude) : null;

      return {
        locationUrl: null, // Not available in our data
        planX: planXValue,
        planY: planYValue,
      };
    }

    // If parent_type is not 'floor', return null metadata
    return null;
  })
  metadata: DeviceMetadataDto | null;

  // Excluded fields - not exposed in API response
  @Exclude()
  device_id: string;

  @Exclude()
  company_code: string;

  @Exclude()
  name: string;

  @Exclude()
  alias: string;

  @Exclude()
  created_at: Date;

  @Exclude()
  updated_at: Date;

  @Exclude()
  object_mapping: unknown;
}
