/**
 * Event Type Enum
 * Maps event_type strings from smart_watch_alert_events.event_types to alertType numbers
 */
export enum EventType {
  HIGH_TEMPERATURE = 'high_temperature',
  LOW_TEMPERATURE = 'low_temperature',
  HIGH_HEART_RATE = 'high_heart_rate',
  LOW_HEART_RATE = 'low_heart_rate',
  LOW_BATTERY = 'low_battery',
  STANDSTILL = 'standstill',
  ENTER_RESTRICTED_ZONE = 'enter_restricted_zone',
  EXIT_SAFETY_ZONE = 'exit_safety_zone',
  SOS = 'sos',
  FALL = 'fall',
  WATCH_OFF = 'watch_off',
  HELMET_OFF = 'helmet_off',
  CLOCK_IN = 'clock_in',
  HEALTH_ABNORMAL = 'health_abnormal',
  AREA_IN = 'area_in',
  GEO_FENCE = 'geo_fence',
  WORKER_MISSING = 'worker_missing',
  CROWD_DENSITY = 'crowd_density',
}

/**
 * Alert Type Enum
 * Maps to API alertType values (1-11)
 */
export enum AlertType {
  ABNORMAL_BLOOD_PRESSURE = 'abnormal-blood-pressure',
  ABNORMAL_BODY_TEMPERATURE = 'abnormal-body-temperature',
  FALL_DETECTION = 'fall-detection',
  STANDSTILL_IDLING = 'standstill-idling-detection',
  ABNORMAL_HEARTBEAT = 'abnormal-heartbeat',
  WORKER_MISSING = 'worker-missing',
  LOW_BATTERY = 'low-battery',
  CROWD_DENSITY = 'crowd-density-too high',
  RESTRICTED_AREA_INTRUSION = 'restricted-area Intrusion',
  SOS = 'SOS',
  OTHERS = 'others',
}

/**
 * Map event_type string to alertType number
 */
export function mapEventTypeToAlertType(eventType: string): string {
  const mapping: Record<string, string> = {
    [EventType.HIGH_TEMPERATURE]: AlertType.ABNORMAL_BODY_TEMPERATURE, // 2
    [EventType.LOW_TEMPERATURE]: AlertType.ABNORMAL_BODY_TEMPERATURE, // 2
    [EventType.HIGH_HEART_RATE]: AlertType.ABNORMAL_HEARTBEAT, // 5
    [EventType.LOW_HEART_RATE]: AlertType.ABNORMAL_HEARTBEAT, // 5
    [EventType.LOW_BATTERY]: AlertType.LOW_BATTERY, // 7
    [EventType.STANDSTILL]: AlertType.STANDSTILL_IDLING, // 4
    [EventType.ENTER_RESTRICTED_ZONE]: AlertType.RESTRICTED_AREA_INTRUSION, // 9
    [EventType.EXIT_SAFETY_ZONE]: AlertType.OTHERS, // 11
    [EventType.SOS]: AlertType.SOS, // 10
    [EventType.FALL]: AlertType.FALL_DETECTION, // 3
    [EventType.WATCH_OFF]: AlertType.OTHERS, // 11
    [EventType.HELMET_OFF]: AlertType.OTHERS, // 11
    [EventType.CLOCK_IN]: AlertType.OTHERS, // 11
    [EventType.HEALTH_ABNORMAL]: AlertType.ABNORMAL_BLOOD_PRESSURE, // 1
    [EventType.AREA_IN]: AlertType.OTHERS, // 11
    [EventType.GEO_FENCE]: AlertType.OTHERS, // 11
  };

  return mapping[eventType] || AlertType.OTHERS;
}

export const CMP_SMART_WATCH_ALERT_TYPE = {
  TEMPERATURE: 'abnormal-body-temperature',
  BLOOD_PRESSURE: 'abnormal-blood-pressure',
  HEART_RATE: 'abnormal-heartbeat',
  WORKER_MISSING: 'worker-missing',
  LOW_BATTERY: 'low-battery',
  RESTRICTED_AREA_INTRUSION: 'restricted-area Intrusion',
  CROWD_DENSITY: 'crowd-density-too high',
  SOS: 'SOS',
  FALL: 'fall-detection',
  STANDSTILL: 'standstill-idling-detection',
};

/**
 * Maps smart watch alert message (en-HK) to CMP Smart Monitoring Alert Type code.
 * Used to resolve alertType from event.alert_message instead of event.event_types[0].
 * Source: smart-monitoring-device – Alert Type table (CIC SSSS API Framework Baseline).
 */
export const SMART_WATCH_MESSAGE_TO_CMP_ALERT_TYPE: Record<string, string> = {
  [EventType.HIGH_TEMPERATURE]: 'abnormal-body-temperature',
  [EventType.LOW_TEMPERATURE]: 'abnormal-body-temperature',
  [EventType.FALL]: 'fall-detection',
  [EventType.STANDSTILL]: 'standstill-idling-detection',
  [EventType.HIGH_HEART_RATE]: 'abnormal-heartbeat',
  [EventType.LOW_HEART_RATE]: 'abnormal-heartbeat',
  [EventType.WORKER_MISSING]: 'worker-missing',
  [EventType.LOW_BATTERY]: 'low-battery',
  [EventType.ENTER_RESTRICTED_ZONE]: 'restricted-area Intrusion',
  [EventType.CROWD_DENSITY]: 'crowd-density-too high',
  [EventType.SOS]: 'SOS',
  'abnormal-blood-pressure': 'abnormal-blood-pressure',
};

/**
 * Parse event_types string or array to array of strings
 * Handles both formats: "['high_temperature']" (string) or ['high_temperature'] (array)
 */
export function parseEventTypes(
  eventTypes: string[] | string | null | undefined,
): string[] {
  if (!eventTypes) {
    return [];
  }

  if (Array.isArray(eventTypes)) {
    return eventTypes;
  }

  if (typeof eventTypes === 'string') {
    try {
      const parsed = JSON.parse(eventTypes) as unknown;
      if (Array.isArray(parsed)) {
        return parsed as string[];
      }
    } catch {
      const match = eventTypes.match(/\[(.*?)\]/);
      if (match && match[1]) {
        return match[1]
          .split(',')
          .map((item) => item.trim().replace(/['"]/g, ''));
      }
    }
  }

  return [];
}

export function getAlertType(eventType: string): string {
  return SMART_WATCH_MESSAGE_TO_CMP_ALERT_TYPE[eventType] || AlertType.OTHERS;
}
