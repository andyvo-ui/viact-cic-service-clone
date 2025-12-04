/**
 * Measurement Type Enum for Gas Sensor
 * Based on CIC API specification HW-GD-007
 *
 * Mapping from ClickHouse gas_meter_events table to CIC measurement types:
 * - temperature_reading → temperature
 * - o2_reading → o2
 * - pm25_reading → pm25
 * - humidity_reading → Humidity
 * - h2s_reading → h2s
 * - co_reading → co
 * - co2_reading → co2
 * - ch4_reading → ch4
 * - lel_reading → lel
 * - offline_reading → onlineStatus (0 = online/yes, >0 = offline/no)
 *
 * Not available in our data:
 * - pm10 (we only have pm25)
 * - Illuminance
 * - windSpeed
 */
export enum MeasurementType {
  TEMPERATURE = 'temperature',
  O2 = 'o2',
  PM10 = 'pm10',
  PM25 = 'pm25',
  HUMIDITY = 'Humidity',
  H2S = 'h2s',
  CO = 'co',
  CO2 = 'co2',
  CH4 = 'ch4',
  LEL = 'lel',
  ILLUMINANCE = 'Illuminance',
  WIND_SPEED = 'windSpeed',
  ONLINE_STATUS = 'onlineStatus',
}

/**
 * Data Type Enum for measurements
 */
export enum MeasurementDataType {
  STRING = 'String',
  NUMBER = 'Number',
  INTEGER = 'Integer',
}

/**
 * Unit mapping for each measurement type
 */
export const MEASUREMENT_UNITS: Record<MeasurementType, string> = {
  [MeasurementType.TEMPERATURE]: '°C',
  [MeasurementType.O2]: '%',
  [MeasurementType.PM10]: 'µg/m³',
  [MeasurementType.PM25]: 'µg/m³',
  [MeasurementType.HUMIDITY]: '%',
  [MeasurementType.H2S]: 'ppm',
  [MeasurementType.CO]: 'ppm',
  [MeasurementType.CO2]: 'ppm',
  [MeasurementType.CH4]: '%LEL',
  [MeasurementType.LEL]: '%LEL',
  [MeasurementType.ILLUMINANCE]: 'lux',
  [MeasurementType.WIND_SPEED]: 'm/s',
  [MeasurementType.ONLINE_STATUS]: '',
};
