/**
 * Smart Lock Event Interface
 * Represents a record from smart_lock_event_logs table (format received from RabbitMQ)
 * Mapping from SmartLockEventLogs entity
 */
export interface SmartLockEvent {
  id?: string;
  asset_id: string; // Device SN
  company_code: string; // Site ID
  event_type: string; // 'unlock', 'close_the_lock', 'out_of_the_area_seal', 'into_the_area_unblocked', 'unpack_door', 'close_box_door'
  unlock_type?: string; // 'card_unlock', 'remote_unlock', 'bluetooth_unlock', 'repo_cutting_unlock', 'sms_unlock', 'area_trigger'
  datetime: Date | string; // Push Time
  longitude?: number | null;
  latitude?: number | null;
  speed?: number | null;
  mileage?: number | null;
  cells?: string | null;
  card?: string | null; // Operator name (for metadata.operatorName)
  password?: string | null;
  battery?: number | null;
  signal_strength?: number | null;
  lock_status?: boolean; // true: locked, false: unlocked
  online_status?: boolean | null;
}
