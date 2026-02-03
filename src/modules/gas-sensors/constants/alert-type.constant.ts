/**
 * Alert Type Enum for Gas Sensor
 * Based on CIC API specification (confined-space Alert Type table)
 *
 * Mapping from ClickHouse gas_meter_alert_events.messages to CIC alertType code:
 * - ['humidity'] → humidity-alert
 * - ['temperature'] → temperature-alert
 * - ['co'] → co-alert
 * - ['co2'] → co2-alert
 * - ['o2'] → o2-alert
 * - ['ch2o'] or ['hcho'] → hcho-alert
 * - ['tvoc'] → tvoc-alert
 * - ['pm25'] or ['pm2'] → pm25-alert
 * - ['pm10'] → pm10-alert
 * - ['h2c'] → h2c-alert
 * - ['ch4'] → ch4-alert
 * - ['windspeed'] → windSpeed
 * - ['lel'] → lel
 * - ['illuminance'] → Illuminance
 * - others → others
 */
/** CIC alert type codes (confined-space Alert Type table) */
export enum AlertType {
  HUMIDITY = 'humidity-alert',
  TEMPERATURE = 'temperature-alert',
  CO = 'co-alert',
  CO2 = 'co2-alert',
  O2 = 'o2-alert',
  HCHO = 'hcho-alert',
  TVOC = 'tvoc-alert',
  PM25 = 'pm25-alert',
  PM10 = 'pm10-alert',
  H2C = 'h2c-alert',
  CH4 = 'ch4-alert',
  WIND_SPEED = 'windSpeed',
  LEL = 'lel',
  ILLUMINANCE = 'Illuminance',
  OTHERS = 'others',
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
  pm25: AlertType.PM25,
  pm2: AlertType.PM25,
  pm10: AlertType.PM10,
  h2c: AlertType.H2C,
  ch4: AlertType.CH4,
  windspeed: AlertType.WIND_SPEED,
  wind_speed: AlertType.WIND_SPEED,
  lel: AlertType.LEL,
  illuminance: AlertType.ILLUMINANCE,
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
  [AlertType.PM25]: {
    'en-HK': 'PM25 Alert',
    'zh-HK': 'PM2.5警報',
    'zh-CN': 'PM2.5警报',
  },
  [AlertType.PM10]: {
    'en-HK': 'PM10 Alert',
    'zh-HK': 'PM10警報',
    'zh-CN': 'PM10警报',
  },
  [AlertType.H2C]: {
    'en-HK': 'H2C Alert',
    'zh-HK': 'H2C警報',
    'zh-CN': 'H2C警报',
  },
  [AlertType.CH4]: {
    'en-HK': 'CH4 Alert',
    'zh-HK': '甲烷警報',
    'zh-CN': '甲烷警报',
  },
  [AlertType.WIND_SPEED]: {
    'en-HK': 'WindSpeed Alert',
    'zh-HK': '風速警報',
    'zh-CN': '风速警报',
  },
  [AlertType.LEL]: {
    'en-HK': 'Lel Alert',
    'zh-HK': '可燃氣體警報',
    'zh-CN': '可燃气体警报',
  },
  [AlertType.ILLUMINANCE]: {
    'en-HK': 'Illuminance Alert',
    'zh-HK': '光照警報',
    'zh-CN': '光照警报',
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
  pm10: 'pm10_reading',
  h2c: 'h2c_reading',
  h2s: 'h2s_reading',
  ch4: 'ch4_reading',
  windspeed: 'wind_speed_reading',
  wind_speed: 'wind_speed_reading',
  lel: 'lel_reading',
  illuminance: 'illuminance_reading',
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
 * @param messages - message types from ClickHouse (e.g. parsed from "['pm25']")
 * @returns AlertType enum value used in CIC alertType field
 */
export function getAlertType(messages: string | string[]): AlertType {
  if (!messages?.length) {
    return AlertType.OTHERS;
  }
  const firstMessage = Array.isArray(messages)
    ? messages[0]?.trim().toLowerCase()
    : messages?.trim().toLowerCase();
  return MESSAGE_TO_ALERT_TYPE[firstMessage] ?? AlertType.OTHERS;
}

export const getAlertTypeFromMessages = getAlertType;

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
