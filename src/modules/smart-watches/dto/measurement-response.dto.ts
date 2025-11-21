import { Exclude, Expose, Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Measurement DTO
 */
export class MeasurementDto {
  @ApiProperty({
    description: 'Measurement type',
    example: 'heartRate',
    enum: [
      'heartRate',
      'temperature',
      'systolic',
      'diastolic',
      'battery',
      'signalStrength',
      'location',
      'onlineStatus',
    ],
  })
  @Expose()
  type: string;

  @ApiProperty({
    description: 'The format to which the data needs to be converted',
    example: 'Number',
    enum: ['String', 'Number', 'Integer'],
  })
  @Expose()
  dataType: string;

  @ApiProperty({
    description:
      'Measurement value, The data is transmitted in string form and then converted by dataType',
    example: '150',
  })
  @Expose()
  value: string;

  @ApiProperty({
    description: 'The unit of value',
    example: 'bpm',
  })
  @Expose()
  unit: string;
}

/**
 * Metadata DTO
 */
export class MetadataDto {
  @ApiPropertyOptional({
    description: 'Coordinate system (WGS-84/ HK1980)',
    example: 'WGS-84',
  })
  @Expose()
  coordinateSystem?: string;

  @ApiPropertyOptional({
    description: "Worker's region ID",
    example: '4390490323',
  })
  @Expose()
  zoneId?: string;
}

/**
 * Measurement Response DTO
 * Mapping from SmartWatchEvent:
 * - company_code -> siteId
 * - sn -> deviceSn
 * - timestamp -> pushTime (ISO 8601 format)
 * - cicSiteId -> null (not available yet)
 * - measurement array from various fields
 * - metadata from location_id and coordinate system
 */
@Exclude()
export class MeasurementResponseDto {
  @ApiProperty({
    description: 'Site ID',
    example: '1693279120646',
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: Record<string, unknown> }) =>
      (obj.company_code as string) || (obj.siteId as string),
  )
  siteId: string;

  @ApiPropertyOptional({
    description: 'cicSiteId',
    example: null,
    nullable: true,
  })
  @Expose()
  @Transform(() => null)
  cicSiteId: number | null = null;

  @ApiProperty({
    description: 'Device SN',
    example: 'SN-8655078237',
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: Record<string, unknown> }) =>
      (obj.sn as string) || (obj.deviceSn as string),
  )
  deviceSn: string;

  @ApiProperty({
    description: 'Push Time (ISO 8601)',
    example: '2025-01-06T14:40:16+08:00',
  })
  @Expose()
  @Transform(({ obj }: { obj: Record<string, unknown> }) => {
    const value =
      (obj.timestamp as Date | string) || (obj.pushTime as Date | string);
    if (!value) return null;
    if (value instanceof Date) {
      const date = value;
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      const seconds = String(date.getSeconds()).padStart(2, '0');

      const offset = -date.getTimezoneOffset();
      const offsetHours = String(Math.floor(Math.abs(offset) / 60)).padStart(
        2,
        '0',
      );
      const offsetMinutes = String(Math.abs(offset) % 60).padStart(2, '0');
      const offsetSign = offset >= 0 ? '+' : '-';

      return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}${offsetSign}${offsetHours}:${offsetMinutes}`;
    }
    return value;
  })
  pushTime: string | null;

  @ApiProperty({
    description: 'Measurement array',
    type: [MeasurementDto],
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: Record<string, unknown> }) =>
      (obj.measurement as MeasurementDto[]) || [],
  )
  measurement: MeasurementDto[];

  @ApiPropertyOptional({
    description: 'Metadata',
    type: MetadataDto,
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: Record<string, unknown> }) =>
      (obj.metadata as MetadataDto | undefined) || null,
  )
  metadata: MetadataDto | null;

  // Excluded fields
  @Exclude()
  id: string;

  @Exclude()
  sn: string;

  @Exclude()
  company_code: string;

  @Exclude()
  timestamp: Date | string;
}
