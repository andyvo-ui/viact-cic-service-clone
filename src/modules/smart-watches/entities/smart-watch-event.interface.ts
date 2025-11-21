/**
 * Smart Watch Event Interface
 * Represents a record from iot_raw_data.smart_watch_events table
 */
export interface SmartWatchEvent {
  id: string;
  timestamp: Date | string;
  sn: string;
  company_code: string;
  event: string | null;
  latitude: number | null;
  longitude: number | null;
  mode: string | null;
  rssi: number | null;
  battery: number | null;
  heart_rate: number | null;
  temperature: number | null;
  blood_oxygen: number | null;
  blood_pressure_systolic: number | null;
  blood_pressure_diastolic: number | null;
  step_count: number | null;
  calorie: number | null;
  distance_travel: number | null;
  fatigue: number | null;
  on_body: boolean | null;
  watch_off: boolean | null;
  helmet_off: boolean | null;
  clock_in: boolean | null;
  health_abnormal: boolean | null;
  area_in: boolean | null;
  geo_fence: boolean | null;
  standstill: boolean | null;
  fall: boolean | null;
  sos: boolean | null;
  in_boundary: string[] | string;
  restricted_zones: string[] | string;
  safety_zones: string[] | string;
  standstill_est_time: number;
  location_id: string;
  worker_id: string | null;
  floor: number;
}
