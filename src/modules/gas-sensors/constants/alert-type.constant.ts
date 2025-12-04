/**
 * Alert Type Enum for Gas Sensor
 * Based on CIC API specification HW-GD-008
 *
 * Mapping from ClickHouse gas_meter_alert_events.messages to CIC alertType:
 * - ['humidity'] → 1-Humidity Alert
 * - ['temperature'] → 2-Temperature Alert
 * - ['co'] → 3-CO Alert
 * - ['co2'] → 4-CO2 Alert
 * - ['o2'] → 5-O2 Alert
 * - ['ch2o'] or ['hcho'] → 6-HCHO Alert
 * - ['tvoc'] → 7-TVOC Alert
 * - ['pm25'] or ['pm2'] → 8-PM2 Alert
 * - ['pm10'] → 9-PM10 Alert
 * - ['h2s'] → 10-H2S Alert (docs say H2C but likely typo)
 * - ['ch4'] → 11-CH4 Alert
 * - others → 9999-Others
 */
export enum AlertType {
  HUMIDITY = 1,
  TEMPERATURE = 2,
  CO = 3,
  CO2 = 4,
  O2 = 5,
  HCHO = 6,
  TVOC = 7,
  PM2 = 8,
  PM10 = 9,
  H2S = 10,
  CH4 = 11,
  OTHERS = 9999,
}

/**
 * Alert Level Enum
 * Based on CIC API specification HW-GD-008
 */
export enum AlertLevel {
  NOTIFICATION = 0,
  MAJOR = 1,
  CRITICAL = 2,
}

/**
 * Alert Message interface (multi-language)
 */
export interface AlertMessage {
  'en-HK': string;
  'zh-HK': string;
  'zh-CN': string;
}

/**
 * Map message type to AlertType
 * Mapping from gas_meter_alert_events.messages array values
 */
export const MESSAGE_TO_ALERT_TYPE: Record<string, AlertType> = {
  humidity: AlertType.HUMIDITY,
  temperature: AlertType.TEMPERATURE,
  co: AlertType.CO,
  co2: AlertType.CO2,
  o2: AlertType.O2,
  ch2o: AlertType.HCHO,
  hcho: AlertType.HCHO,
  tvoc: AlertType.TVOC,
  pm25: AlertType.PM2,
  pm2: AlertType.PM2,
  pm10: AlertType.PM10,
  h2s: AlertType.H2S,
  ch4: AlertType.CH4,
  lel: AlertType.OTHERS, // LEL maps to others or could be CH4 related
};

/**
 * Alert messages for each alert type (multi-language)
 * Mapping: alertType → { en-HK, zh-HK, zh-CN }
 */
export const ALERT_TYPE_MESSAGES: Record<AlertType, AlertMessage> = {
  [AlertType.HUMIDITY]: {
    'en-HK': 'Humidity Alert',
    'zh-HK': '濕度警報',
    'zh-CN': '湿度警报',
  },
  [AlertType.TEMPERATURE]: {
    'en-HK': 'Temperature Alert',
    'zh-HK': '溫度警報',
    'zh-CN': '温度警报',
  },
  [AlertType.CO]: {
    'en-HK': 'CO Alert',
    'zh-HK': '一氧化碳警報',
    'zh-CN': '一氧化碳警报',
  },
  [AlertType.CO2]: {
    'en-HK': 'CO2 Alert',
    'zh-HK': '二氧化碳警報',
    'zh-CN': '二氧化碳警报',
  },
  [AlertType.O2]: {
    'en-HK': 'O2 Alert',
    'zh-HK': '氧氣警報',
    'zh-CN': '氧气警报',
  },
  [AlertType.HCHO]: {
    'en-HK': 'HCHO Alert',
    'zh-HK': '甲醛警報',
    'zh-CN': '甲醛警报',
  },
  [AlertType.TVOC]: {
    'en-HK': 'TVOC Alert',
    'zh-HK': 'TVOC警報',
    'zh-CN': 'TVOC警报',
  },
  [AlertType.PM2]: {
    'en-HK': 'PM2.5 Alert',
    'zh-HK': 'PM2.5警報',
    'zh-CN': 'PM2.5警报',
  },
  [AlertType.PM10]: {
    'en-HK': 'PM10 Alert',
    'zh-HK': 'PM10警報',
    'zh-CN': 'PM10警报',
  },
  [AlertType.H2S]: {
    'en-HK': 'H2S Alert',
    'zh-HK': '硫化氫警報',
    'zh-CN': '硫化氢警报',
  },
  [AlertType.CH4]: {
    'en-HK': 'CH4 Alert',
    'zh-HK': '甲烷警報',
    'zh-CN': '甲烷警报',
  },
  [AlertType.OTHERS]: {
    'en-HK': 'Gas Alert',
    'zh-HK': '氣體警報',
    'zh-CN': '气体警报',
  },
};

/**
 * Map message string to reading field name in gas_meter_events
 * Used to get alertNum value from the event
 */
export const MESSAGE_TO_READING_FIELD: Record<string, string> = {
  humidity: 'humidity_reading',
  temperature: 'temperature_reading',
  co: 'co_reading',
  co2: 'co2_reading',
  o2: 'o2_reading',
  ch2o: 'ch2o_reading',
  hcho: 'ch2o_reading',
  pm25: 'pm25_reading',
  pm2: 'pm25_reading',
  h2s: 'h2s_reading',
  ch4: 'ch4_reading',
  lel: 'lel_reading',
};

/**
 * Parse messages array from ClickHouse (stored as string like "['pm25']")
 * @param messages - The messages field from ClickHouse
 * @returns Array of message strings
 */
export function parseAlertMessages(messages: string | string[]): string[] {
  if (Array.isArray(messages)) {
    return messages;
  }
  // Parse string format like "['pm25']" or "['o2', 'h2s']"
  try {
    // Remove quotes and brackets, split by comma
    const cleaned = messages
      .replace(/^\[|\]$/g, '') // Remove [ and ]
      .replace(/'/g, '') // Remove single quotes
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.length > 0);
    return cleaned;
  } catch {
    return [];
  }
}

/**
 * Get AlertType from messages array
 * @param messages - Array of message types from ClickHouse
 * @returns AlertType enum value
 */
export function getAlertTypeFromMessages(messages: string[]): AlertType {
  if (messages.length === 0) {
    return AlertType.OTHERS;
  }
  const firstMessage = messages[0].toLowerCase();
  return MESSAGE_TO_ALERT_TYPE[firstMessage] || AlertType.OTHERS;
}

/**
 * Get AlertMessage object for a given AlertType
 * @param alertType - The alert type
 * @returns AlertMessage with translations
 */
export function getAlertMessage(alertType: AlertType): AlertMessage {
  return (
    ALERT_TYPE_MESSAGES[alertType] || ALERT_TYPE_MESSAGES[AlertType.OTHERS]
  );
}
