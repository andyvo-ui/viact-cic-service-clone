import { Exclude, Expose, Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SmartLockDeviceInfo } from '../entities/smart_lock_device_info.entity';
import {
  mapLockTypeToNumber,
  DeviceStatus,
  LocationType,
} from '../constants/hardware-platforms.const';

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
    description: 'Floor plan X-axis',
    example: '15',
    nullable: true,
  })
  @Expose()
  planX: string | null;

  @ApiPropertyOptional({
    description: 'Floor plan Y-axis',
    example: '30',
    nullable: true,
  })
  @Expose()
  planY: string | null;

  @ApiPropertyOptional({
    description: 'Location description',
    example: 'xxx block 2',
    nullable: true,
  })
  @Expose()
  locationDesc: string | null;

  @ApiPropertyOptional({
    description: 'Longitude (required when locationType = 1)',
    example: '116.033196',
    nullable: true,
  })
  @Expose()
  longitude: string | null;

  @ApiPropertyOptional({
    description: 'Latitude (required when locationType = 1)',
    example: '23.418995',
    nullable: true,
  })
  @Expose()
  latitude: string | null;
}

/**
 * Device Response DTO
 * Mapping from SmartLockDeviceInfo entity to API response format
 */
@Exclude()
export class DeviceResponseDto {
  @ApiProperty({
    description: 'Site ID',
    example: '1693279120646',
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: SmartLockDeviceInfo | Record<string, unknown> }) =>
      (obj as SmartLockDeviceInfo).company_code ||
      (obj as Record<string, unknown>).siteId ||
      null,
  )
  siteId: string | null;

  @ApiPropertyOptional({
    description: 'CIC Site ID',
    example: null,
    nullable: true,
  })
  @Expose()
  @Transform(() => null)
  cicSiteId: number | null = null;

  @ApiProperty({
    description: 'Device SN',
    example: '791405004873',
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: SmartLockDeviceInfo | Record<string, unknown> }) => {
      const device = obj as SmartLockDeviceInfo;
      return device.id || (obj as Record<string, unknown>).deviceSn || null;
    },
  )
  deviceSn: string | null;

  @ApiProperty({
    description: 'Device Name',
    example: 'lock001',
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: SmartLockDeviceInfo | Record<string, unknown> }) => {
      const device = obj as SmartLockDeviceInfo;
      return device.name || (obj as Record<string, unknown>).deviceName || null;
    },
  )
  deviceName: string | null;

  @ApiProperty({
    description:
      'Lock type (1: WiFi Lock, 2: Bluetooth Lock, 3: 4G Lock, 4: LoRa Lock, 5: Other Lock)',
    example: 2,
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: SmartLockDeviceInfo | Record<string, unknown> }) => {
      const device = obj as SmartLockDeviceInfo;
      const lockType = device.type;

      // If type is NULL or undefined, return OTHER_LOCK (5)
      if (!lockType || lockType === null || lockType === undefined) {
        return 5; // OTHER_LOCK
      }

      // If type is a string, map it to number
      if (typeof lockType === 'string') {
        return mapLockTypeToNumber(lockType);
      }

      // If type is a number and valid (1-5), return it
      if (typeof lockType === 'number' && lockType >= 1 && lockType <= 5) {
        return lockType;
      }

      // Default to OTHER_LOCK (5) if invalid
      return 5;
    },
  )
  lockType: number;

  @ApiProperty({
    description: 'Device status (1: Binding in progress, 2: Disabled, 3: Idle)',
    example: 3,
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: SmartLockDeviceInfo | Record<string, unknown> }) => {
      // Determine blnState based on lock_status
      // According to CIC docs:
      // 1 = Binding in progress
      // 2 = Disabled
      // 3 = Idle
      //
      // Note: From lock_status boolean alone, we cannot determine "Binding in progress" (1)
      // We can only distinguish between Disabled (2) and Idle (3)
      // Binding status would require additional business logic or fields
      const device = obj as SmartLockDeviceInfo;
      const lockStatus = device.lock_status;

      // Handle boolean: false = DISABLED (2), true = IDLE (3)
      if (typeof lockStatus === 'boolean') {
        return lockStatus === false ? DeviceStatus.DISABLED : DeviceStatus.IDLE;
      }

      // Handle number/string: 0 or '0' = DISABLED (2), otherwise IDLE (3)
      if (lockStatus === 0 || lockStatus === '0' || lockStatus === false) {
        return DeviceStatus.DISABLED;
      }

      // Default to IDLE (3) if lock_status is truthy or null/undefined
      // Note: BINDING (1) status cannot be determined from lock_status boolean alone
      // Would need additional fields or business logic to determine binding state
      return DeviceStatus.IDLE;
    },
  )
  blnState: number;

  @ApiPropertyOptional({
    description:
      'Location type (1: GPS positioning, 2: Floor Plan positioning)',
    example: 1,
    nullable: true,
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: SmartLockDeviceInfo | Record<string, unknown> }) => {
      const device = obj as SmartLockDeviceInfo;

      // Check if device has both longitude and latitude
      // Note: loc_type from database cannot be mapped to CIC locationType
      // CIC only has 2 values (1=GPS, 2=Floor Plan), but database has 0, 1, 2
      // So we determine locationType based on longitude/latitude only
      const hasGPS =
        device.longitude !== null &&
        device.longitude !== undefined &&
        device.longitude !== 0 &&
        device.latitude !== null &&
        device.latitude !== undefined &&
        device.latitude !== 0;

      // If has both longitude and latitude, return GPS (1)
      // Otherwise return null (no location data)
      return hasGPS ? LocationType.GPS : null;
    },
  )
  locationType: number | null;

  @ApiPropertyOptional({
    description:
      'Metadata with location information (null if no GPS coordinates)',
    type: DeviceMetadataDto,
    nullable: true,
  })
  @Expose()
  @Transform(
    ({ obj }: { obj: SmartLockDeviceInfo | Record<string, unknown> }) => {
      const device = obj as SmartLockDeviceInfo;

      // Check if device has both longitude and latitude
      // Note: loc_type from database cannot be mapped to CIC locationType
      // CIC only has 2 values (1=GPS, 2=Floor Plan), but database has 0, 1, 2
      // So we determine based on longitude/latitude only
      const hasGPS =
        device.longitude !== null &&
        device.longitude !== undefined &&
        device.longitude !== 0 &&
        device.latitude !== null &&
        device.latitude !== undefined &&
        device.latitude !== 0;

      // Always return metadata object with all fields
      // Values are null if not available
      const metadata: DeviceMetadataDto = {
        locationUrl: null,
        planX: null,
        planY: null,
        locationDesc: device.description || null,
        // If has GPS, include longitude and latitude, otherwise null
        longitude: hasGPS ? String(device.longitude) : null,
        latitude: hasGPS ? String(device.latitude) : null,
      };

      // Return metadata object with all fields
      return metadata;
    },
  )
  metadata: DeviceMetadataDto;

  // Excluded fields - not exposed in API response
  @Exclude()
  id: string;

  @Exclude()
  company_code: string;

  @Exclude()
  name: string;

  @Exclude()
  description: string;

  @Exclude()
  type: string;

  @Exclude()
  lock_status: boolean;

  @Exclude()
  loc_type: number;

  @Exclude()
  longitude: number;

  @Exclude()
  latitude: number;

  @Exclude()
  created_at: Date;

  @Exclude()
  updated_at: Date;
}
