import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

/**
 * E-Permit Properties DTO
 * For category4S: e-permit
 * Based on CIC SSSS API Software-004 Response
 */
export class EPermitPropertiesDto {
  @ApiProperty({ description: 'E-permit ID', example: '8403438443' })
  @Expose()
  epermitId: string;

  @ApiProperty({ description: 'E-permit Name', example: 'xxx e-permit 1' })
  @Expose()
  epermitName: string;

  @ApiProperty({
    description: 'URL to the PDF file',
    example: 'https://xxxxx.pdf',
  })
  @Expose()
  epermitUrl: string;

  @ApiProperty({
    description: 'Status of the E-permit',
    example: 1,
    enum: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
  })
  @Expose()
  epermitStatus: number;

  @ApiProperty({
    description: 'The expiry date and time of the permit (ISO 8601)',
    example: '2025-01-10T00:01+08:00',
  })
  @Expose()
  expirationTime: string;

  @ApiProperty({
    description: 'Creation date and time of the permit (ISO 8601)',
    example: '2025-05-16T09:00:01+08:00',
  })
  @Expose()
  createTime: string;
}

/**
 * Plant Tool Properties DTO
 * For category4S: digitalised-tracking-system
 * Based on CIC SSSS API Framework - Software Data Field (Appendix C)
 */
export class PlantToolPropertiesDto {
  // Key Fields (from CIC docs)
  @ApiProperty({ description: 'Vendor site ID', example: '1693279120646' })
  @Expose()
  siteId: string;

  @ApiPropertyOptional({ description: 'CIC site ID', example: 4338493849 })
  @Expose()
  cicSiteId?: number;

  // Device/Machine identifiers
  @ApiPropertyOptional({ description: 'Device/Machine Serial Number' })
  @Expose()
  deviceSn?: string;

  @ApiPropertyOptional({
    description: 'Device Status',
    example: 1,
    enum: [1, 2, 3],
  })
  @Expose()
  deviceStatus?: number;

  @ApiProperty({
    description:
      'Machine ID (Equipment ID) - Primary identifier for querying detail',
    example: '1504855704',
  })
  @Expose()
  machineId: string;

  @ApiPropertyOptional({
    description: 'Machine Type',
    example: 1,
  })
  @Expose()
  machineType?: number;

  @ApiPropertyOptional({
    description: 'Type/Category',
    example: 1,
  })
  @Expose()
  type?: number;

  @ApiPropertyOptional({ description: 'Operators' })
  @Expose()
  operators?: string | null;

  @ApiPropertyOptional({
    description: 'Entry Date (ISO 8601)',
    example: '2025-01-10T00:00:00+08:00',
  })
  @Expose()
  entryDate?: string | null;

  @ApiPropertyOptional({
    description: 'Departure Date (ISO 8601)',
    example: '2025-12-31T23:59:59+08:00',
  })
  @Expose()
  departureDate?: string | null;

  @ApiPropertyOptional({
    description: 'Check Status',
    example: 1,
  })
  @Expose()
  checkStatus?: number;

  @ApiPropertyOptional({ description: 'Image URL' })
  @Expose()
  imageUrl?: string | null;

  @ApiPropertyOptional({ description: 'Model' })
  @Expose()
  model?: string | null;

  @ApiPropertyOptional({ description: 'Safe Load' })
  @Expose()
  safeLoad?: string | null;

  @ApiPropertyOptional({ description: 'Brand' })
  @Expose()
  brand?: string | null;

  @ApiPropertyOptional({ description: 'Voltage' })
  @Expose()
  voltage?: number | null;

  @ApiPropertyOptional({ description: 'Manufacturer' })
  @Expose()
  manufacturer?: string | null;

  @ApiPropertyOptional({
    description: 'Manufacture Date (ISO 8601)',
    example: '2023-01-15T00:00:00+08:00',
  })
  @Expose()
  manufactureDate?: string | null;

  @ApiPropertyOptional({ description: 'Certificate Number' })
  @Expose()
  certificateNumber?: string | null;

  @ApiPropertyOptional({
    description: 'Certificate Start Date (ISO 8601)',
    example: '2024-01-01T00:00:00+08:00',
  })
  @Expose()
  certificateStartDate?: string | null;

  @ApiPropertyOptional({
    description: 'Certificate End Date (ISO 8601)',
    example: '2025-12-31T23:59:59+08:00',
  })
  @Expose()
  certificateEndDate?: string | null;

  @ApiPropertyOptional({
    description: 'Certificate Status',
    example: 1,
  })
  @Expose()
  certificateStatus?: number;

  @ApiPropertyOptional({ description: 'Inspector ID' })
  @Expose()
  inspectorId?: number | null;

  @ApiPropertyOptional({ description: 'Inspector Name' })
  @Expose()
  inspectorName?: string | null;

  @ApiPropertyOptional({ description: 'Creator' })
  @Expose()
  creator?: string | null;

  @ApiPropertyOptional({
    description: 'Create Time (ISO 8601)',
    example: '2024-06-15T10:30:00+08:00',
  })
  @Expose()
  createTime?: string;

  @ApiPropertyOptional({ description: 'Longitude' })
  @Expose()
  longitude?: number;

  @ApiPropertyOptional({ description: 'Latitude' })
  @Expose()
  latitude?: number;
}

/**
 * VR Training Properties DTO (Placeholder for future implementation)
 * For category4S: vr-training
 */
export class VrTrainingPropertiesDto {
  @ApiProperty({ description: 'Training ID' })
  @Expose()
  trainingId: string;

  @ApiPropertyOptional({ description: 'Training Name' })
  @Expose()
  trainingName?: string;

  // Add more fields as needed when requirements are available
}
