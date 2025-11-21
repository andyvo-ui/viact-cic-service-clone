/**
 * Smart Watch Alert Event Interface
 * Represents a record from iot_raw_data.smart_watch_alert_events table
 * Note: event_types can be string (like "['high_temperature']") or array
 */
export interface SmartWatchAlertEvent {
  id: string;
  event_id: string;
  event_types: string[] | string;
  trigger_time: Date | string;
}
