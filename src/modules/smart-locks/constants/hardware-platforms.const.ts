/**
 * Smart Lock Type Enum
 * Maps to lockType values in API (1-5)
 */
export enum SmartLockType {
  WIFI_LOCK = 'wifi_lock',
  BLUETOOTH_LOCK = 'bluetooth_lock',
  FOUR_G_LOCK = '4g_lock',
  LORA_LOCK = 'lora_lock',
  OTHER_LOCK = 'other_lock',
}

/**
 * Map SmartLockType enum to API lockType number
 */
export function mapLockTypeToNumber(lockType: string): number {
  const mapping: Record<string, number> = {
    [SmartLockType.WIFI_LOCK]: 1,
    [SmartLockType.BLUETOOTH_LOCK]: 2,
    [SmartLockType.FOUR_G_LOCK]: 3,
    [SmartLockType.LORA_LOCK]: 4,
    [SmartLockType.OTHER_LOCK]: 5,
  };

  return mapping[lockType] || 5; // Default to OTHER_LOCK
}

/**
 * Map API lockType number to SmartLockType enum
 */
export function mapNumberToLockType(lockType: number): string {
  const mapping: Record<number, string> = {
    1: SmartLockType.WIFI_LOCK,
    2: SmartLockType.BLUETOOTH_LOCK,
    3: SmartLockType.FOUR_G_LOCK,
    4: SmartLockType.LORA_LOCK,
    5: SmartLockType.OTHER_LOCK,
  };

  return mapping[lockType] || SmartLockType.OTHER_LOCK;
}

/**
 * Device Status Enum (blnState)
 * Maps to blnState values in API according to CIC docs:
 * 1 = Binding in progress
 * 2 = Disabled
 * 3 = Idle
 */
export enum DeviceStatus {
  BINDING = 1, // Binding in progress: Indicates that the device is in normal use
  DISABLED = 2, // Disabled: Indicates that the device is disabled
  IDLE = 3, // Idle: Indicates that the device is available and idle
}

/**
 * Location Type Enum
 * Maps to locationType values in API
 */
export enum LocationType {
  GPS = 1, // GPS positioning - longitude and latitude are required
  FLOOR_PLAN = 2, // Floor Plan positioning - planX and planY are required
}
