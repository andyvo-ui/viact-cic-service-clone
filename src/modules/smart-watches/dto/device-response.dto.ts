import { Exclude, Expose, Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Context DTO for worker information
 */
export class WorkerContextDto {
  @ApiPropertyOptional({
    description: 'Worker ID, unique identifier for worker',
    example: '30054724',
  })
  @Expose()
  workerID?: string;

  @ApiPropertyOptional({
    description: 'Worker Name',
    example: 'jack',
  })
  @Expose()
  workerName?: string;

  @ApiPropertyOptional({
    description: 'Phone number',
    example: '65460368',
  })
  @Expose()
  phone?: string;

  @ApiPropertyOptional({
    description: 'Work Trade',
  })
  @Expose()
  workTrade?: string;

  @ApiPropertyOptional({
    description: "Worker's Contractor ID",
  })
  @Expose()
  ContractorID?: string;

  @ApiPropertyOptional({
    description: "Worker's Contractor Name",
  })
  @Expose()
  ContractorName?: string;

  @ApiPropertyOptional({
    description: "Worker's gender",
  })
  @Expose()
  Gender?: string;

  @ApiPropertyOptional({
    description: "Worker's Age",
  })
  @Expose()
  Age?: string;
}

/**
 * Device Response DTO
 * Mapping from SmartWatch entity:
 * - id -> deviceSn
 * - company_code -> siteId
 * - name -> deviceName
 * - created_at -> pushTime (ISO 8601 format)
 * - cicSiteId -> null (not available yet)
 * - context -> null (not available yet)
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
      (obj.id as string) || (obj.deviceSn as string),
  )
  deviceSn: string;

  @ApiProperty({
    description: 'Device Name',
    example: 'watch 001',
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: Record<string, unknown> }) =>
      (obj.name as string) || (obj.deviceName as string),
  )
  deviceName: string;

  @ApiProperty({
    description: 'Push Time (ISO 8601)',
    example: '2025-01-06T14:40:16+08:00',
  })
  @Expose()
  @Transform(({ obj }: { obj: Record<string, unknown> }) => {
    const value =
      (obj.created_at as Date | string) || (obj.pushTime as Date | string);
    if (!value) return null;
    // Convert Date to ISO 8601 string with timezone
    if (value instanceof Date) {
      // Format: 2025-01-06T14:40:16+08:00
      const date = value;
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      const seconds = String(date.getSeconds()).padStart(2, '0');

      // Get timezone offset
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

  @ApiPropertyOptional({
    description: 'Worker Info',
    type: WorkerContextDto,
    nullable: true,
  })
  @Expose()
  @Transform(() => null)
  context: WorkerContextDto | null = null;

  // Excluded fields - not exposed in API response
  @Exclude()
  id: string;

  @Exclude()
  company_code: string;

  @Exclude()
  name: string;

  @Exclude()
  created_at: Date;

  @Exclude()
  timestamp: Date;

  @Exclude()
  description: string;

  @Exclude()
  updated_at: Date;
}
