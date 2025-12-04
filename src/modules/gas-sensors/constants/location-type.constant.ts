/**
 * Location Type Enum for Gas Sensor devices
 * Based on CIC API specification HW-GD-006
 */
export enum LocationType {
  /**
   * GPS positioning - uses longitude and latitude
   */
  GPS_POSITIONING = 1,

  /**
   * Floor plan positioning - uses planX and planY
   */
  FLOOR_PLAN_POSITIONING = 2,
}

/**
 * Parent type constants from object_mapping table
 */
export const ParentType = {
  FLOOR: 'floor',
} as const;

/**
 * Map parent_type to locationType
 * @param parentType - The parent_type value from object_mapping
 * @returns LocationType or null
 */
export function mapParentTypeToLocationType(
  parentType: string | null | undefined,
): LocationType | null {
  if (parentType === ParentType.FLOOR) {
    return LocationType.FLOOR_PLAN_POSITIONING;
  }
  return null;
}
