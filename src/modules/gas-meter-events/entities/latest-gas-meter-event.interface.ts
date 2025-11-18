/**
 * Latest Gas Meter Event Interface
 * Represents a record from iot_raw_data.latest_gas_meter_events table
 */
export interface LatestGasMeterEvent {
  id: string;
  date_last_seen_utc: Date | string;
  sn: string;
  company_code: string;
  h2s_reading: number | null;
  co_reading: number | null;
  o2_reading: number | null;
  lel_reading: number | null;
  ch4_reading: number | null;
  co2_reading: number | null;
  pm25_reading: number | null;
  temperature_reading: number | null;
  ch2o_reading: number;
  humidity_reading: number;
  so2_reading: number | null;
  offline_reading: string | null;
  lel_m_reading: string | null;
}
