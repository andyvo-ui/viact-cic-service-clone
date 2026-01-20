import { AlertMessageDto } from 'src/modules/smart-locks/constants/alert-type.constant';
import { AlertType } from './alert-type.constant';

/**
 * Alert Message Map
 * Maps alert types to multi-language messages (zh-CN, zh-HK, en-HK)
 */
export const ALERT_MESSAGE_MAP: Record<number, AlertMessageDto> = {
  [AlertType.ABNORMAL_BLOOD_PRESSURE]: {
    'zh-CN': '异常血压',
    'zh-HK': '異常血壓',
    'en-HK': 'Abnormal blood pressure',
  },
  [AlertType.ABNORMAL_BODY_TEMPERATURE]: {
    'zh-CN': '异常体温',
    'zh-HK': '異常體溫',
    'en-HK': 'Abnormal body temperature',
  },
  [AlertType.FALL_DETECTION]: {
    'zh-CN': '跌倒检测',
    'zh-HK': '跌倒檢測',
    'en-HK': 'Fall detection',
  },
  [AlertType.STANDSTILL_IDLING]: {
    'zh-CN': '静止/怠工检测',
    'zh-HK': '靜止/怠工檢測',
    'en-HK': 'Standstill/idling detection',
  },
  [AlertType.ABNORMAL_HEARTBEAT]: {
    'zh-CN': '异常心跳',
    'zh-HK': '異常心跳',
    'en-HK': 'Abnormal heartbeat',
  },
  [AlertType.WORKER_MISSING]: {
    'zh-CN': '工人失踪',
    'zh-HK': '工人失蹤',
    'en-HK': 'Worker missing',
  },
  [AlertType.LOW_BATTERY]: {
    'zh-CN': '低电量',
    'zh-HK': '低電量',
    'en-HK': 'Low battery',
  },
  [AlertType.CROWD_DENSITY]: {
    'zh-CN': '人群密度过高',
    'zh-HK': '人群密度過高',
    'en-HK': 'Crowd density too high',
  },
  [AlertType.RESTRICTED_AREA_INTRUSION]: {
    'zh-CN': '限制区域入侵',
    'zh-HK': '限制區域入侵',
    'en-HK': 'Restricted Area Intrusion',
  },
  [AlertType.SOS]: {
    'zh-CN': '紧急求救',
    'zh-HK': '緊急求救',
    'en-HK': 'SOS',
  },
  [AlertType.OTHERS]: {
    'zh-CN': '其他',
    'zh-HK': '其他',
    'en-HK': 'Others',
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
