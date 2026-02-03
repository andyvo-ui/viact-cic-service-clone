import { AlertMessageDto } from 'src/modules/smart-locks/constants/alert-type.constant';
import { AlertType, CMP_SMART_WATCH_ALERT_TYPE } from './alert-type.constant';
import { AlertMessage } from 'src/modules/gas-sensors/constants/alert-type.constant';

/**
 * Alert Message Map
 * Maps alert types to multi-language messages (zh-CN, zh-HK, en-HK)
 */
export const ALERT_TYPE_MESSAGES: Record<number, AlertMessageDto> = {
  [CMP_SMART_WATCH_ALERT_TYPE.BLOOD_PRESSURE]: {
    'zh-CN': '异常血压',
    'zh-HK': '異常血壓',
    'en-HK': 'Abnormal blood pressure',
  },
  [CMP_SMART_WATCH_ALERT_TYPE.TEMPERATURE]: {
    'zh-CN': '异常体温',
    'zh-HK': '異常體溫',
    'en-HK': 'Abnormal body temperature',
  },
  [CMP_SMART_WATCH_ALERT_TYPE.FALL]: {
    'zh-CN': '跌倒检测',
    'zh-HK': '跌倒檢測',
    'en-HK': 'Fall detection',
  },
  [CMP_SMART_WATCH_ALERT_TYPE.STANDSTILL]: {
    'zh-CN': '静止/怠工检测',
    'zh-HK': '靜止/怠工檢測',
    'en-HK': 'Standstill/idling detection',
  },
  [CMP_SMART_WATCH_ALERT_TYPE.HEART_RATE]: {
    'zh-CN': '异常心跳',
    'zh-HK': '異常心跳',
    'en-HK': 'Abnormal heartbeat',
  },
  [CMP_SMART_WATCH_ALERT_TYPE.WORKER_MISSING]: {
    'zh-CN': '工人失踪',
    'zh-HK': '工人失蹤',
    'en-HK': 'Worker missing',
  },
  [CMP_SMART_WATCH_ALERT_TYPE.LOW_BATTERY]: {
    'zh-CN': '低电量',
    'zh-HK': '低電量',
    'en-HK': 'Low battery',
  },
  [CMP_SMART_WATCH_ALERT_TYPE.CROWD_DENSITY]: {
    'zh-CN': '人群密度过高',
    'zh-HK': '人群密度過高',
    'en-HK': 'Crowd density too high',
  },
  [CMP_SMART_WATCH_ALERT_TYPE.RESTRICTED_AREA_INTRUSION]: {
    'zh-CN': '限制区域入侵',
    'zh-HK': '限制區域入侵',
    'en-HK': 'Restricted Area Intrusion',
  },
  [CMP_SMART_WATCH_ALERT_TYPE.SOS]: {
    'zh-CN': '紧急求救',
    'zh-HK': '緊急求救',
    'en-HK': 'SOS',
  },
};

/**
 * Default alert message for unknown alert types
 */
export const DEFAULT_ALERT_MESSAGE: AlertMessageDto = {
  'zh-CN': '其他',
  'zh-HK': '其他',
  'en-HK': 'Others',
};

/**
 * Get AlertMessage object for a given AlertType
 * @param alertType - The alert type
 * @returns AlertMessage with translations
 */
export function getAlertMessage(alertType: string): AlertMessage {
  return (
    (ALERT_TYPE_MESSAGES[alertType] as AlertMessage | undefined) ||
    (ALERT_TYPE_MESSAGES[AlertType.OTHERS] as AlertMessage | undefined) ||
    DEFAULT_ALERT_MESSAGE
  );
}
