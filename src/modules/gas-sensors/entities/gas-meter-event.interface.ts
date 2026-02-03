/**
 * Interface for ClickHouse gas_meter_events table
 * Table: iot_raw_data.gas_meter_events
 *
 * Mapping to CIC API HW-GD-007 response:
 * - id → (internal use only)
 * - date_last_seen_utc → pushTime (ISO 8601 format)
 * - sn → deviceSn
 * - company_code → siteId
 * - h2s_reading → measurement.type = "h2s"
 * - co_reading → measurement.type = "co"
 * - o2_reading → measurement.type = "o2"
 * - lel_reading → measurement.type = "lel"
 * - ch4_reading → measurement.type = "ch4"
 * - co2_reading → measurement.type = "co2"
 * - pm25_reading → measurement.type = "pm25"
 * - temperature_reading → measurement.type = "temperature"
 * - ch2o_reading → (not mapped - no CIC equivalent)
 * - humidity_reading → measurement.type = "Humidity"
 * - so2_reading → (not mapped - no CIC equivalent)
 * - latitude → (not used in measurements response)
 * - longitude → (not used in measurements response)
 * - offline_reading → measurement.type = "onlineStatus" (0 = "yes", >0 = "no")
 * - source → (not mapped)
 * - lel_m_reading → (not mapped)
 */
export interface GasMeterEvent {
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
  ch2o_reading: number | null;
  humidity_reading: number | null;
  so2_reading: number | null;
  latitude: number | null;
  longitude: number | null;
  offline_reading: number;
  source: string;
  lel_m_reading: string | null;

  pm10_reading?: number | null;
  windSpeed_reading?: number | null;
  illuminance_reading?: number | null;
}
