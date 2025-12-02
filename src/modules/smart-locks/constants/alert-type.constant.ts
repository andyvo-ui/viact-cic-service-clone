/**
 * Alert Type Constants for Smart Locks
 * Based on CIC documentation: 19.7HW-ELK-007
 */
export enum AlertType {
  LOW_BATTERY_POWER = 1, // Low battery power
  NOT_LOCKED_FOR_LONG_TIME = 2, // Not locked for a long time
  LOCK_ROD_ROPE_WIRE_DAMAGED = 3, // The lock rod/lock rope wire is damaged
  FAILED_TO_UNLOCK = 4, // Failed to unlock
  SHELL_DAMAGE = 5, // Shell damage
  LOCK_ROD_DAMAGED = 6, // The lock rod was damaged
  OPEN_COVER_MAIN_UNIT = 7, // Open the cover of the main unit
  MOTOR_ABNORMALITY = 8, // Motor abnormality
  OTHERS = 9, // others
}

/**
 * Alert Level Constants
 * Based on CIC documentation
 */
export enum AlertLevel {
  NOTIFICATION = 0, // Notification
  MAJOR = 1, // Major
  CRITICAL = 2, // Critical
}

/**
 * Alert Message Map
 * Maps alert types to multi-language messages (zh-CN, zh-HK, en-HK)
 * Based on CIC documentation: 19.7HW-ELK-007
 */
export interface AlertMessageDto {
  'en-HK': string;
  'zh-HK': string;
  'zh-CN': string;
}

export const ALERT_MESSAGE_MAP: Record<number, AlertMessageDto> = {
  [AlertType.LOW_BATTERY_POWER]: {
    'en-HK': 'Low battery power',
    'zh-HK': '低電量',
    'zh-CN': '低电量',
  },
  [AlertType.NOT_LOCKED_FOR_LONG_TIME]: {
    'en-HK': 'Not locked for a long time',
    'zh-HK': '長時間未鎖定',
    'zh-CN': '长时间未锁定',
  },
  [AlertType.LOCK_ROD_ROPE_WIRE_DAMAGED]: {
    'en-HK': 'The lock rod/lock rope wire is damaged',
    'zh-HK': '鎖桿/鎖繩線損壞',
    'zh-CN': '锁杆/锁绳线损坏',
  },
  [AlertType.FAILED_TO_UNLOCK]: {
    'en-HK': 'Failed to unlock',
    'zh-HK': '解鎖失敗',
    'zh-CN': '解锁失败',
  },
  [AlertType.SHELL_DAMAGE]: {
    'en-HK': 'Shell damage',
    'zh-HK': '外殼損壞',
    'zh-CN': '外壳损坏',
  },
  [AlertType.LOCK_ROD_DAMAGED]: {
    'en-HK': 'The lock rod was damaged',
    'zh-HK': '鎖桿損壞',
    'zh-CN': '锁杆损坏',
  },
  [AlertType.OPEN_COVER_MAIN_UNIT]: {
    'en-HK': 'Open the cover of the main unit',
    'zh-HK': '打開主機蓋',
    'zh-CN': '打开主机盖',
  },
  [AlertType.MOTOR_ABNORMALITY]: {
    'en-HK': 'Motor abnormality',
    'zh-HK': '電機異常',
    'zh-CN': '电机异常',
  },
  [AlertType.OTHERS]: {
    'en-HK': 'Others',
    'zh-HK': '其他',
    'zh-CN': '其他',
  },
};

/**
 * Default alert message for unknown alert types
 */
export const DEFAULT_ALERT_MESSAGE: AlertMessageDto = {
  'en-HK': 'Others',
  'zh-HK': '其他',
  'zh-CN': '其他',
};

/**
 * Get alert message by alert type
 * @param alertType Alert type (1-9)
 * @returns Alert message object with multi-language support
 */
export function getAlertMessage(alertType: number): AlertMessageDto {
  return ALERT_MESSAGE_MAP[alertType] || DEFAULT_ALERT_MESSAGE;
}

/**
 * Map alarm_type from database to CIC alertType (1-9)
 * Mapping from SmartLockAlarmTypes in smart_lock_alarm_event.entity.ts:
 * - 45 (LOW_BATTERY) -> 1 (Low battery power)
 * - 42 (UNLOCK_FOR_TOO_LONG) -> 2 (Not locked for a long time)
 * - 40 (ROPE_CUT) -> 3 (The lock rod/lock rope wire is damaged)
 * - 401 (LOCK_PICKING_ALARM) -> 3 (The lock rod/lock rope wire is damaged)
 * - 43 (WRONG_PASS_MANY_TIME) -> 4 (Failed to unlock)
 * - 44 (INVALID_CARD) -> 4 (Failed to unlock)
 * - 46 (BACK_COVER_OPEN) -> 7 (Open the cover of the main unit)
 * - 41 (VIBRATION) -> 8 (Motor abnormality)
 * - 400 (VIBRATION_ALARM) -> 8 (Motor abnormality)
 * - 47 (CARD_LOCK) -> 9 (Others)
 * - Other values -> 9 (Others)
 * @param alarmType Alarm type from database (40, 41, 42, 43, 44, 45, 46, 47, 400, 401)
 * @returns CIC Alert type (1-9)
 */
export function mapAlarmTypeToAlertType(
  alarmType: number | null | undefined,
): number {
  if (alarmType === null || alarmType === undefined) {
    return AlertType.OTHERS;
  }

  // Mapping from DB alarm_type to CIC alertType
  const mapping: Record<number, number> = {
    // 1: Low battery power
    45: AlertType.LOW_BATTERY_POWER, // LOW_BATTERY

    // 2: Not locked for a long time
    42: AlertType.NOT_LOCKED_FOR_LONG_TIME, // UNLOCK_FOR_TOO_LONG

    // 3: The lock rod/lock rope wire is damaged
    40: AlertType.LOCK_ROD_ROPE_WIRE_DAMAGED, // ROPE_CUT
    401: AlertType.LOCK_ROD_ROPE_WIRE_DAMAGED, // LOCK_PICKING_ALARM

    // 4: Failed to unlock
    43: AlertType.FAILED_TO_UNLOCK, // WRONG_PASS_MANY_TIME
    44: AlertType.FAILED_TO_UNLOCK, // INVALID_CARD

    // 5: Shell damage - No direct mapping from DB, use OTHERS

    // 6: The lock rod was damaged - No direct mapping from DB, use OTHERS

    // 7: Open the cover of the main unit
    46: AlertType.OPEN_COVER_MAIN_UNIT, // BACK_COVER_OPEN

    // 8: Motor abnormality
    41: AlertType.MOTOR_ABNORMALITY, // VIBRATION
    400: AlertType.MOTOR_ABNORMALITY, // VIBRATION_ALARM

    // 9: Others
    47: AlertType.OTHERS, // CARD_LOCK
  };

  // Return mapped value or default to OTHERS (9)
  return mapping[alarmType] || AlertType.OTHERS;
}

/**
 * Determine alert level based on alert type
 * Default to NOTIFICATION (0) as per CIC docs
 * @param alertType Alert type (1-9)
 * @returns Alert level (0-2)
 */
export function getAlertLevel(alertType: number): number {
  // Default to NOTIFICATION (0) as per CIC docs
  // Can be customized based on business logic
  return AlertLevel.NOTIFICATION;
}
