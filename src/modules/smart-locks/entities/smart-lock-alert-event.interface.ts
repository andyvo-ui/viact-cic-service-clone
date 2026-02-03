/**
 * Smart Lock Alert Event Interface
 * Represents a record from smart_lock_alarm_events table (format received from RabbitMQ)
 * Mapping from SmartLockAlarmEvent entity
 */
export interface SmartLockAlertEvent {
  id: string;
  asset_id: string; // Device SN
  company_code: string; // Site ID
  gateway_id?: string | null;
  alarm_type: number; // Alarm type from database (40, 41, 42, 43, 44, 45, 46, 47, 400, 401)
  datetime: Date | string; // Alert Time
  longitude?: number | null;
  latitude?: number | null;
  speed?: number | null;
  mileage?: number | null;
  cells?: string | null;
  describe?: string | null;
  file_index?: string | null;
  alert_message?: string | null;
}
