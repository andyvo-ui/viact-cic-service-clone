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
  ABNORMAL_BLOOD_PRESSURE = 1,
  ABNORMAL_BODY_TEMPERATURE = 2,
  FALL_DETECTION = 3,
  STANDSTILL_IDLING = 4,
  ABNORMAL_HEARTBEAT = 5,
  WORKER_MISSING = 6,
  LOW_BATTERY = 7,
  CROWD_DENSITY = 8,
  RESTRICTED_AREA_INTRUSION = 9,
  SOS = 10,
  OTHERS = 11,
}

/**
 * Map event_type string to alertType number
 */
export function mapEventTypeToAlertType(eventType: string): number {
  const mapping: Record<string, number> = {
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

  // Handle string format like "['high_temperature']" or '["high_temperature"]'
  if (typeof eventTypes === 'string') {
    try {
      // Try to parse as JSON array
      const parsed = JSON.parse(eventTypes);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      // If JSON parse fails, try to extract from string representation
      // Match pattern: ['value'] or ["value"]
      const match = eventTypes.match(/\[(.*?)\]/);
      if (match && match[1]) {
        // Split by comma and clean up quotes
        return match[1]
          .split(',')
          .map((item) => item.trim().replace(/['"]/g, ''));
      }
    }
  }

  return [];
}
