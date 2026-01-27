/**
 * Interface for ClickHouse gas_meter_alert_events table
 * Table: iot_raw_data.gas_meter_alert_events
 *
 * Mapping to CIC API HW-GD-008 response:
 * - id → alertId
 * - event_id → join with gas_meter_events.id to get device info
 * - messages → parse to determine alertType (e.g., ['pm25'] → 8-PM2 Alert)
 * - company_code → siteId
 * - created_at → alertTime (ISO 8601 format)
 * - updated_at → (not mapped)
 * - break_rule_operator → determine thresholdMax/thresholdMin
 *   - "greaterThan" or ">" → break_rule_value is thresholdMax
 *   - "lessThan" or "<" → break_rule_value is thresholdMin
 * - break_rule_value → thresholdMax or thresholdMin (based on operator)
 * - level → alertLevel (0-Notification, 1-Major, 2-Critical)
 * - source → (not mapped)
 *
 * From joined gas_meter_events:
 * - sn → deviceSn
 * - date_last_seen_utc → pushTime
 * - *_reading fields → alertNum (based on messages type)
 */
export interface GasMeterAlertEvent {
  id: string;
  event_id: string | null;
  alertMessage?: string;
  messages: string | string[];
  company_code: string | null;
  created_at: Date | string | null;
  updated_at: Date | string | null;
  break_rule_operator: string | null;
  break_rule_value: number | null;
  level: string;
  source: string;
  alert_rules?: { fact: string, operator: string, value: number }[];
}

/**
 * Combined interface for alert event joined with meter event
 * Used when querying alerts with device information
 */
export interface GasMeterAlertEventWithDevice extends GasMeterAlertEvent {
  // From gas_meter_events table
  sn: string;
  date_last_seen_utc: Date | string;
  // Reading fields for alertNum
  h2s_reading: number | null;
  co_reading: number | null;
  o2_reading: number | null;
  lel_reading: number | null;
  ch4_reading: number | null;
  co2_reading: number | null;
  pm25_reading: number | null;
  temperature_reading: number | null;
  humidity_reading: number | null;
  ch2o_reading: number | null;
  latitude: number | null;
  longitude: number | null;
}
