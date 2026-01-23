import { CicDeviceCategory } from '../mcp/enums/device-category.enum';
import { McpAlertMessage } from '../mcp/interfaces/mcp-alert-message.interface';

/**
 * Mapping from engine ID (string) to alert message ID (number)
 * Used to convert engine field from Detection entity to alertType
 */
export const ENGINE_TO_ALERT_MESSAGE_MAP: Record<string, number> = {
  // Alert Type 1: Fatigued driving
  'driver-fatigue': 1,
  drowsiness: 1,

  // Alert Type 2: No driver
  'no-driver': 2, // not exists in the database

  // Alert Type 3: Making or receiving phone calls
  'making-or-receiving-phone-calls': 3, // not exists in the database

  // Alert Type 4: Smoking behaviour
  smoking: 4,

  // Alert Type 5: Distracted driving
  'driver-distraction': 5,
  'driver-distraction-dzass': 5,

  // Alert Type 6: Not wearing a safety helmet
  'safety-helmet': 6,
  'no-safety-helmet': 6,
  'safety-helmet-dr': 6,
  'safety-helmet-runtime-3s': 6,
  helmet: 6,

  // Alert Type 7: Not wearing a reflective vest
  'reflective-vest': 7,
  'no-reflective-vest': 7,
  'no-reflective-ves': 7,
  'safety-jacket': 7,
  'safety-jacket-dr': 7,
  'safety-jacket-runtime-3s': 7,
  'No Safety Jacket': 7,

  // Alert Type 8: Open flame
  'open-flame': 8, // not exists in the database
  sparking: 8,
  'hot-work': 8,

  // Alert Type 9: Open smoke
  'open-smoke': 9, // not exists in the database
  'fire-and-smoke': 9,

  // Alert Type 10: Restricted area
  'restricted-area': 10, // not exists in the database
  'danger-zone': 10,
  'danger-zone-blueonly-ymtw': 10,
  'danger-zone-ce1503': 10,
  'danger-zone-cpt-machine': 10,
  'danger-zone-dl': 10,
  'danger-zone-hmos': 10,
  'danger-zone-ktcd': 10,
  'danger-zone-lifting-stk': 10,
  'danger-zone-mix-ymtw': 10,
  'danger-zone-tower-crane': 10,
  'danger-zone-tower-crane-kch': 10,
  'danger-zone-tta3': 10,
  'danger-zone-vimov': 10,
  'cwe-helmet-danger-zone': 10,
  'tsp-helmet-danger-zone': 10,
  'blue-helmet-only': 10,
  'red-helmet-only': 10,
  'white-helmet-only': 10,
  'red-zone': 10,
  danger_zone_path: 10,
  unauthorized: 10,
  'unauthorized-access-by-face-recognition': 10,
  'unauthorized-access-ce2307': 10,
  'unauthorized-access-face': 10,
  'unauthorized-access-fln': 10,
  'unauthorized-access-obayashi': 10,
  'unauthorized-access-swc': 10,
  'unauthorized-driver': 10,
  'unauthorized-driver-dzass': 10,
  'unauthorized-license-plate': 10,
  'unauthorized-machinery-entry': 10,
  perimeter_intrusion: 10,

  // Alert Type 11: Mechanical approach
  'mechanical-approach': 11, // not exists in the database
  'anti-collision': 11,
  'anti-collision-dr': 11,
  'anti-collision-person': 11,
  'anti-collision-vehicle': 11,
  'barrier-collision': 11,
  'bridge-collision': 11,
  'height-clearance-bar-collision': 11,
  'traffic-accident-water-barrier-collision': 11,
  'traffic-cone_fence_water-barrier': 11,

  // Alert Type 12: Edge dangerous area
  'edge-dangerous-area': 12, // not exists in the database
  'person-near-edge': 12,
  'open-edge': 12,
  over_edge: 12,
  'working-near-edge': 12,
  'cliff-alert': 12,
  'floor-opening': 12,
  'floor-opening-not-surrounded-by-barricade': 12,
  'floor-opening-not-surrounded-by-barricade-dr': 12,
  'obstacles-near-floor-opening': 12,
  'obstacles-near-floor-opening-dr': 12,
  'person-near-unguarded-floor-opening-dr': 12,
  'uncovered-manhole': 12,

  // Alert Type 13: Lifting area
  'lifting-area': 13, // not exists in the database
  'no-outrigger': 13,
  'no-pad': 13,
  'no-shackle': 13,
  hook: 13,
  'hook-downwards': 13,
  'hook-upwards': 13,
  'safe-lifting-3s': 13,
  worker_under_load: 13,

  // Alert Type 14: Machinery speeding
  'machinery-speeding': 14, // not exists in the database
  overspeed: 14,
  'speed-limit': 14,
  'speed-limit-estimation': 14,

  // Alert Type 15: Not wearing a safety belt
  'safety-belt': 15, // not exists in the database
  'no-safety-belt': 15, // not exists in the database

  // Alert Type 16: Lifting height exceeding the authorized limit
  'lifting-height': 16, // not exists in the database
  'lifting-height-exceeding-the-authorized-limit': 16, // not exists in the database

  // Alert Type 17: Others (default for unmapped engines)
  // All other engines will default to 17 via getAlertMessageIdFromEngine function
};

/**
 * Get alert message ID from engine ID
 * @param engineId Engine ID (string)
 * @returns Alert message ID (number), defaults to 17 (Others) if not found
 */
export function getAlertMessageIdFromEngine(engineId: string): number {
  return ENGINE_TO_ALERT_MESSAGE_MAP[engineId] || 17;
}

/**
 * Reverse mapping from alert message ID to engine ID
 * When multiple engine IDs map to the same alert message ID,
 * selects the most appropriate one based on:
 * 1. Prefers engines that exist in the database (no "not exists" comment)
 * 2. Prefers shorter, cleaner names (without suffixes like -dr, -runtime-3s, etc.)
 * 3. Prefers names without "no-" prefix when alternatives exist
 */
export const ALERT_MESSAGE_TO_ENGINE_MAP: Record<number, string> = {
  1: 'driver-fatigue', // Fatigued driving - prefers existing engine with clear name
  2: 'no-driver', // No driver - only option (not exists in DB)
  3: 'making-or-receiving-phone-calls', // Making or receiving phone calls - only option (not exists in DB)
  4: 'smoking', // Smoking behaviour - only option, exists in DB
  5: 'driver-distraction', // Distracted driving - prefers without suffix
  6: 'safety-helmet', // Not wearing a safety helmet - prefers without prefix/suffix
  7: 'safety-jacket', // Not wearing a reflective vest - prefers without prefix/suffix
  8: 'sparking', // Open flame - prefers shorter existing engine
  9: 'fire-and-smoke', // Open smoke - only existing engine
  10: 'danger-zone', // Restricted area - prefers shorter existing engine without suffix
  11: 'anti-collision', // Mechanical approach - prefers without suffix
  12: 'person-near-edge', // Edge dangerous area - prefers clear existing engine
  13: 'hook', // Lifting area - prefers shorter name without prefix
  14: 'overspeed', // Machinery speeding - prefers shorter existing engine
  15: 'safety-belt', // Not wearing a safety belt - prefers without "no-" prefix (not exists in DB)
  16: 'lifting-height', // Lifting height exceeding the authorized limit - prefers shorter name (not exists in DB)
  17: 'others', // Others - no mapping, handled by default
  // Alert Type 17: Others - no mapping, handled by default
};

/**
 * Get engine ID from alert message ID
 * Returns the most appropriate engine ID for the given alert message ID
 * @param alertMessageId Alert message ID (number)
 * @returns Engine ID (string), or undefined if not found
 */
export function getEngineIdFromAlertMessage(
  alertMessageId: number,
): string | undefined {
  return ALERT_MESSAGE_TO_ENGINE_MAP[alertMessageId];
}

export const ALERT_MESSAGE_MAP: Record<number, McpAlertMessage> = {
  1: {
    'en-HK': 'Fatigued driving',
    'zh-HK': '疲勞駕駛',
    'zh-CN': '疲劳驾驶',
  },
  2: {
    'en-HK': 'No driver',
    'zh-HK': '無司機',
    'zh-CN': '无司机',
  },
  3: {
    'en-HK': 'Making or receiving phone calls',
    'zh-HK': '撥打或接聽電話',
    'zh-CN': '拨打或接听电话',
  },
  4: {
    'en-HK': 'Smoking behaviour',
    'zh-HK': '抽煙行為',
    'zh-CN': '抽烟行为',
  },
  5: {
    'en-HK': 'Distracted driving',
    'zh-HK': '分心駕駛',
    'zh-CN': '分心驾驶',
  },
  6: {
    'en-HK': 'Not wearing a safety helmet',
    'zh-HK': '未佩戴安全頭盔',
    'zh-CN': '未佩戴安全头盔',
  },
  7: {
    'en-HK': 'Not wearing a reflective vest',
    'zh-HK': '未穿著反光背心',
    'zh-CN': '未穿着反光背心',
  },
  8: {
    'en-HK': 'Open flame',
    'zh-HK': '明火',
    'zh-CN': '明火',
  },
  9: {
    'en-HK': 'Open smoke',
    'zh-HK': '明煙',
    'zh-CN': '明烟',
  },
  10: {
    'en-HK': 'Restricted area',
    'zh-HK': '限制區域',
    'zh-CN': '限制区域',
  },
  11: {
    'en-HK': 'Mechanical approach',
    'zh-HK': '機械接近',
    'zh-CN': '机械接近',
  },
  12: {
    'en-HK': 'Edge dangerous area',
    'zh-HK': '邊緣危險區域',
    'zh-CN': '边缘危险区域',
  },
  13: {
    'en-HK': 'Lifting area',
    'zh-HK': '起重區域',
    'zh-CN': '起重区域',
  },
  14: {
    'en-HK': 'Machinery speeding',
    'zh-HK': '機械超速',
    'zh-CN': '机械超速',
  },
  15: {
    'en-HK': 'Not wearing a safety belt',
    'zh-HK': '未佩戴安全帶',
    'zh-CN': '未佩戴安全带',
  },
  16: {
    'en-HK': 'Lifting height exceeding the authorized limit',
    'zh-HK': '起重高度超過授權限制',
    'zh-CN': '起重高度超过授权限制',
  },
  17: {
    'en-HK': 'Others',
    'zh-HK': '其他',
    'zh-CN': '其他',
  },
};

export function getAlertMessageFromEngine(engine: string): McpAlertMessage {
  return ALERT_MESSAGE_MAP[getAlertMessageIdFromEngine(engine)];
}

export function getAiMonitorCategory4SFromEngine(
  engine: string | string[],
): CicDeviceCategory {
  const engines = Array.isArray(engine) ? engine : [engine];
  let category4S = CicDeviceCategory.AI_MONITORING;
  if (engines.includes('danger-zone-tower-crane')) {
    category4S = CicDeviceCategory.TOWER_CRANE;
  } else if (engines.includes('danger-zone-dl')) {
    category4S = CicDeviceCategory.MOBILE_PLANT_OPERATION;
  }
  return category4S;
}
