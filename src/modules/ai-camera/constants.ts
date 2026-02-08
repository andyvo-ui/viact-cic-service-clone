import { CicDeviceCategory } from '../mcp/enums/device-category.enum';
import { McpAlertMessage } from '../mcp/interfaces/mcp-alert-message.interface';

/**
 * Mapping from engine name (string) to CIC Alert Type Code (string) for ai-monitoring.
 * Based on Appendix H - Alert Type Table (Category 4S: ai-monitoring).
 * Used when sending alerts to CIC API which expects string alert type codes.
 */
export const ENGINE_TO_ALERT_TYPE_CODE_MAP: Record<string, string> = {
  // fatigued-driving
  'driver-fatigue': 'fatigued-driving',
  drowsiness: 'fatigued-driving',

  // no-driver
  'no-driver': 'no-driver',

  // receiving-phone-calls (Making or receiving phone calls)
  'making-or-receiving-phone-calls': 'receiving-phone-calls',

  // smoking-behaviour
  smoking: 'smoking-behaviour',

  // distracted-driving
  'driver-distraction': 'distracted-driving',
  'driver-distraction-dzass': 'distracted-driving',

  // not-wearing-safety-helmet
  'safety-helmet': 'not-wearing-safety-helmet',
  'no-safety-helmet': 'not-wearing-safety-helmet',
  'safety-helmet-dr': 'not-wearing-safety-helmet',
  'safety-helmet-runtime-3s': 'not-wearing-safety-helmet',
  helmet: 'not-wearing-safety-helmet',

  // not-wearing-reflective-vest
  'reflective-vest': 'not-wearing-reflective-vest',
  'no-reflective-vest': 'not-wearing-reflective-vest',
  'no-reflective-ves': 'not-wearing-reflective-vest',
  'safety-jacket': 'not-wearing-reflective-vest',
  'safety-jacket-dr': 'not-wearing-reflective-vest',
  'safety-jacket-runtime-3s': 'not-wearing-reflective-vest',
  'No Safety Jacket': 'not-wearing-reflective-vest',

  // open-flame
  'open-flame': 'open-flame',
  sparking: 'open-flame',
  'hot-work': 'open-flame',

  // open-smoke
  'open-smoke': 'open-smoke',
  'fire-and-smoke': 'open-smoke',

  // tower-crane (Category 4S: TOWER_CRANE)
  'danger-zone-tower-crane': 'people-in-lifting-range',
  'danger-zone-tower-crane-kch': 'people-in-lifting-range',

  // restricted-area
  'restricted-area': 'restricted-area',
  'danger-zone': 'restricted-area',
  'danger-zone-blueonly-ymtw': 'restricted-area',
  'danger-zone-ce1503': 'restricted-area',
  'danger-zone-cpt-machine': 'restricted-area',
  'danger-zone-dl': 'restricted-area',
  'danger-zone-hmos': 'restricted-area',
  'danger-zone-ktcd': 'restricted-area',
  'danger-zone-lifting-stk': 'restricted-area',
  'danger-zone-mix-ymtw': 'restricted-area',
  'danger-zone-tta3': 'restricted-area',
  'danger-zone-vimov': 'restricted-area',
  'cwe-helmet-danger-zone': 'restricted-area',
  'tsp-helmet-danger-zone': 'restricted-area',
  'blue-helmet-only': 'restricted-area',
  'red-helmet-only': 'restricted-area',
  'white-helmet-only': 'restricted-area',
  'red-zone': 'restricted-area',
  danger_zone_path: 'restricted-area',
  unauthorized: 'restricted-area',
  'unauthorized-access-by-face-recognition': 'restricted-area',
  'unauthorized-access-ce2307': 'restricted-area',
  'unauthorized-access-face': 'restricted-area',
  'unauthorized-access-fln': 'restricted-area',
  'unauthorized-access-obayashi': 'restricted-area',
  'unauthorized-access-swc': 'restricted-area',
  'unauthorized-driver': 'restricted-area',
  'unauthorized-driver-dzass': 'restricted-area',
  'unauthorized-license-plate': 'restricted-area',
  'unauthorized-machinery-entry': 'restricted-area',
  perimeter_intrusion: 'restricted-area',

  // mechanical-approach
  'mechanical-approach': 'mechanical-approach',
  'anti-collision': 'mechanical-approach',
  'anti-collision-dr': 'mechanical-approach',
  'anti-collision-person': 'mechanical-approach',
  'anti-collision-vehicle': 'mechanical-approach',
  'barrier-collision': 'mechanical-approach',
  'bridge-collision': 'mechanical-approach',
  'height-clearance-bar-collision': 'mechanical-approach',
  'traffic-accident-water-barrier-collision': 'mechanical-approach',
  'traffic-cone_fence_water-barrier': 'mechanical-approach',

  // edge-dangerous-area
  'edge-dangerous-area': 'edge-dangerous-area',
  'person-near-edge': 'edge-dangerous-area',
  'open-edge': 'edge-dangerous-area',
  over_edge: 'edge-dangerous-area',
  'working-near-edge': 'edge-dangerous-area',
  'cliff-alert': 'edge-dangerous-area',
  'floor-opening': 'edge-dangerous-area',
  'floor-opening-not-surrounded-by-barricade': 'edge-dangerous-area',
  'floor-opening-not-surrounded-by-barricade-dr': 'edge-dangerous-area',
  'obstacles-near-floor-opening': 'edge-dangerous-area',
  'obstacles-near-floor-opening-dr': 'edge-dangerous-area',
  'person-near-unguarded-floor-opening-dr': 'edge-dangerous-area',
  'uncovered-manhole': 'edge-dangerous-area',

  // lifting-area
  'lifting-area': 'lifting-area',
  'no-outrigger': 'lifting-area',
  'no-pad': 'lifting-area',
  'no-shackle': 'lifting-area',
  hook: 'lifting-area',
  'hook-downwards': 'lifting-area',
  'hook-upwards': 'lifting-area',
  'safe-lifting-3s': 'lifting-area',
  worker_under_load: 'lifting-area',

  // machinery-speeding
  'machinery-speeding': 'machinery-speeding',
  overspeed: 'machinery-speeding',
  'speed-limit': 'machinery-speeding',
  'speed-limit-estimation': 'machinery-speeding',

  // not-wearing-safety-belt
  'safety-belt': 'not-wearing-safety-belt',
  'no-safety-belt': 'not-wearing-safety-belt',

  // others (lifting height / unmapped engines - CIC ai-monitoring has no lifting-height code)
  'lifting-height': 'others',
  'lifting-height-exceeding-the-authorized-limit': 'others',
  others: 'others',

  // mobile-plant-operation (Category 4S: MOBILE_PLANT_OPERATION)
  'mobile-plant-intrusion': 'too-close-distance',
};

/**
 * Get CIC Alert Type Code (string) from engine name for ai-monitoring.
 * @param engineName Engine name (string)
 * @returns Alert Type Code (string), defaults to 'others' if not found
 */
export function getAlertTypeCodeFromEngine(engineName: string): string {
  return ENGINE_TO_ALERT_TYPE_CODE_MAP[engineName] ?? 'others';
}

/**
 * Mapping from CIC Alert Type Code (string) to localized alert messages for ai-monitoring.
 * Based on Appendix H - Alert Type Table (Category 4S: ai-monitoring).
 */
export const ALERT_MESSAGE_MAP: Record<string, McpAlertMessage> = {
  'fatigued-driving': {
    'en-HK': 'Fatigued driving',
    'zh-HK': '疲勞駕駛',
    'zh-CN': '疲劳驾驶',
  },
  'no-driver': {
    'en-HK': 'No driver',
    'zh-HK': '無司機',
    'zh-CN': '无司机',
  },
  'receiving-phone-calls': {
    'en-HK': 'Making or receiving phone calls',
    'zh-HK': '撥打或接聽電話',
    'zh-CN': '拨打或接听电话',
  },
  'smoking-behaviour': {
    'en-HK': 'Smoking behaviour',
    'zh-HK': '抽煙行為',
    'zh-CN': '抽烟行为',
  },
  'distracted-driving': {
    'en-HK': 'Distracted driving',
    'zh-HK': '分心駕駛',
    'zh-CN': '分心驾驶',
  },
  'not-wearing-safety-helmet': {
    'en-HK': 'Not wearing a safety helmet',
    'zh-HK': '未佩戴安全頭盔',
    'zh-CN': '未佩戴安全头盔',
  },
  'not-wearing-reflective-vest': {
    'en-HK': 'Not wearing a reflective vest',
    'zh-HK': '未穿著反光背心',
    'zh-CN': '未穿着反光背心',
  },
  'open-flame': {
    'en-HK': 'Open flame',
    'zh-HK': '明火',
    'zh-CN': '明火',
  },
  'open-smoke': {
    'en-HK': 'Open smoke',
    'zh-HK': '明煙',
    'zh-CN': '明烟',
  },
  'restricted-area': {
    'en-HK': 'Restricted area',
    'zh-HK': '限制區域',
    'zh-CN': '限制区域',
  },
  'mechanical-approach': {
    'en-HK': 'Mechanical approach',
    'zh-HK': '機械接近',
    'zh-CN': '机械接近',
  },
  'edge-dangerous-area': {
    'en-HK': 'Edge dangerous area',
    'zh-HK': '邊緣危險區域',
    'zh-CN': '边缘危险区域',
  },
  'lifting-area': {
    'en-HK': 'Lifting area',
    'zh-HK': '起重區域',
    'zh-CN': '起重区域',
  },
  'machinery-speeding': {
    'en-HK': 'Machinery speeding',
    'zh-HK': '機械超速',
    'zh-CN': '机械超速',
  },
  'not-wearing-safety-belt': {
    'en-HK': 'Not wearing a safety belt',
    'zh-HK': '未佩戴安全帶',
    'zh-CN': '未佩戴安全带',
  },
  // tower-crane
  'people-in-lifting-range': {
    'en-HK': 'There are people in the lifting range',
    'zh-HK': '起重範圍內有人',
    'zh-CN': '起重范围内有人',
  },
  // mobile-plant-operation
  'too-close-distance': {
    'en-HK': 'Too close distance warning',
    'zh-HK': '距離過近警告',
    'zh-CN': '距离过近警告',
  },
  others: {
    'en-HK': 'Others',
    'zh-HK': '其他',
    'zh-CN': '其他',
  },
};

const DEFAULT_ALERT_MESSAGE: McpAlertMessage = ALERT_MESSAGE_MAP.others;

export function getAlertMessageFromEngine(engine: string): McpAlertMessage {
  const alertTypeCode = getAlertTypeCodeFromEngine(engine);
  return ALERT_MESSAGE_MAP[alertTypeCode] ?? DEFAULT_ALERT_MESSAGE;
}

export function getAiMonitorCategory4SFromEngine(
  engine: string | string[],
): CicDeviceCategory {
  const engines = Array.isArray(engine) ? engine : [engine];
  let category4S = CicDeviceCategory.AI_MONITORING;
  if (engines.includes('danger-zone-tower-crane')) {
    category4S = CicDeviceCategory.TOWER_CRANE;
  } else if (engines.includes('mobile-plant-intrusion')) {
    category4S = CicDeviceCategory.MOBILE_PLANT_OPERATION;
  }
  return category4S;
}

/**
 * Classify monitor category from its engines using company_settings sub_engines.
 * A monitor with empty engines is ai-monitoring.
 */
export function getCategory4SFromEnginesWithSubEngines(
  monitorEngines: string[] | null | undefined,
  towerCraneSubEngines: string[],
  dlSubEngines: string[],
): CicDeviceCategory {
  const engines = Array.isArray(monitorEngines) ? monitorEngines : [];
  if (engines.length === 0) {
    return CicDeviceCategory.AI_MONITORING;
  }
  const hasTowerCrane = engines.some((e) => towerCraneSubEngines.includes(e));
  if (hasTowerCrane) {
    return CicDeviceCategory.TOWER_CRANE;
  }
  const hasDl = engines.some((e) => dlSubEngines.includes(e));
  if (hasDl) {
    return CicDeviceCategory.MOBILE_PLANT_OPERATION;
  }
  return CicDeviceCategory.AI_MONITORING;
}
