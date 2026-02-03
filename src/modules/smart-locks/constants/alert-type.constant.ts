import { AlertLevel } from 'src/modules/gas-sensors/constants/alert-type.constant';

export const AlertType = {
  ROPE_CUT: 40,
  VIBRATION: 41,
  UNLOCK_FOR_TOO_LONG: 42,
  WRONG_PASS_MANY_TIME: 43, // is wrong password for 5 times
  INVALID_CARD: 44,
  LOW_BATTERY: 45,
  BACK_COVER_OPEN: 46,
  CARD_LOCK: 47, // card lock (no idea on this)

  OTHERS: 999,
};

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
  [AlertType.LOW_BATTERY]: {
    'en-HK': 'Low battery power',
    'zh-HK': '低電量',
    'zh-CN': '低电量',
  },
  [AlertType.UNLOCK_FOR_TOO_LONG]: {
    'en-HK': 'Not locked for a long time',
    'zh-HK': '長時間未鎖定',
    'zh-CN': '长时间未锁定',
  },
  [AlertType.ROPE_CUT]: {
    'en-HK': 'The lock rod/lock rope wire is damaged',
    'zh-HK': '鎖桿/鎖繩線損壞',
    'zh-CN': '锁杆/锁绳线损坏',
  },
  [AlertType.WRONG_PASS_MANY_TIME]: {
    'en-HK': 'Failed to unlock',
    'zh-HK': '解鎖失敗',
    'zh-CN': '解锁失败',
  },
  [AlertType.INVALID_CARD]: {
    'en-HK': 'Shell damage',
    'zh-HK': '外殼損壞',
    'zh-CN': '外壳损坏',
  },
  [AlertType.BACK_COVER_OPEN]: {
    'en-HK': 'The lock rod was damaged',
    'zh-HK': '鎖桿損壞',
    'zh-CN': '锁杆损坏',
  },
  [AlertType.BACK_COVER_OPEN]: {
    'en-HK': 'Open the cover of the main unit',
    'zh-HK': '打開主機蓋',
    'zh-CN': '打开主机盖',
  },
  [AlertType.VIBRATION]: {
    'en-HK': 'Motor abnormality',
    'zh-HK': '電機異常',
    'zh-CN': '电机异常',
  },
  [AlertType.CARD_LOCK]: {
    'en-HK': 'Card lock',
    'zh-HK': '卡鎖',
    'zh-CN': '卡锁',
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
 * @param alertType Alert type as number (40, 41, 42, 43, 44, 45, 46, 47, 400, 401)
 * @returns Alert message object with multi-language support
 */
export function getAlertMessage(alertType: number): AlertMessageDto {
  const key = Number(alertType);
  return ALERT_MESSAGE_MAP[key] || DEFAULT_ALERT_MESSAGE;
}

export function mapAlarmTypeToAlertType(
  alarmType: number | null | undefined,
): string {
  if (alarmType === null || alarmType === undefined) {
    return String(AlertType.OTHERS);
  }

  // Mapping from DB alarm_type to CIC alertType
  // VIACT Alarm Types:
  // 40 is rope cut
  // 41 is vibration
  // 42 is unlock for too long
  // 43 is wrong password for 5 times
  // 44 is invalid card
  // 45 low battery
  // 46 back cover open
  // 47 card lock (no idea on this)
  const mapping: Record<number, string> = {
    45: 'low-battery', // map to LOW_BATTERY
    42: 'unlock-for-long-time', // map to UNLOCK_FOR_TOO_LONG
    40: 'lock-damaged', // map to ROPE_CUT
    43: 'failed-to-unlock', // map to WRONG_PASS_MANY_TIME
    46: 'open-main-unit', // map to BACK_COVER_OPEN
    41: 'motor-abnormality', // map to VIBRATION

    47: 'others', // map to CARD_LOCK
    44: 'others', // map to INVALID_CARD
  };

  // Return mapped value or default to OTHERS (9) as string
  const value = mapping[alarmType] ?? 'others';
  return String(value);
}
