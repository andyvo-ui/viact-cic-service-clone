/**
 * Smart Watch Push E2E Test Fixtures
 * CIC SSSS API Framework Baseline v0.12 - smart-monitoring-device category
 *
 * Provides:
 * - Input data factories (devices, alerts, measurements)
 * - CMP mock setup utilities
 * - CIC payload assertion helpers for smart-monitoring-device
 */
import type { SmartWatch } from '../../../src/modules/smart-watches/entities/smart_watch.entity';
import type { SmartWatchEventAlert } from '../../../src/modules/smart-watches/entities/smart-watch-event.interface';
import type { SmartWatchEvent } from '../../../src/modules/smart-watches/entities/smart-watch-event.interface';

// =============================================================================
// Device Input Factories (SmartWatch-like)
// =============================================================================

export interface SmartWatchDeviceInputOverrides {
  id?: string;
  company_code?: string | null;
  name?: string | null;
  description?: string | null;
  created_at?: Date;
  updated_at?: Date;
  worker?: { id: string; name: string; phone: string } | null;
}

/**
 * Create a valid SmartWatch-like input for device create/update/delete testing
 */
export function createDeviceInput(
  overrides: SmartWatchDeviceInputOverrides = {},
): SmartWatch {
  const base: SmartWatch = {
    id: overrides.id ?? 'watch-001',
    company_code: overrides.company_code ?? 'XPC',
    name: overrides.name ?? 'Test Smart Watch',
    description: overrides.description ?? 'Test description',
    created_at: overrides.created_at ?? new Date('2025-01-01T00:00:00Z'),
    updated_at: overrides.updated_at ?? new Date('2025-01-15T10:30:00Z'),
    worker: overrides.worker ?? {
      id: 'worker-001',
      name: 'John Doe',
      phone: '12345678',
    },
  };
  return { ...base, ...overrides } as SmartWatch;
}

// =============================================================================
// Alert Input Factories (SmartWatchEventAlert-like)
// =============================================================================

export interface SmartWatchAlertInputOverrides {
  id?: string;
  event_id?: string;
  event_types?: string[] | string;
  trigger_time?: Date | string;
  sn?: string | null;
  company_code?: string | null;
  alert_level?: number | null;
  temperature?: number | null;
  heart_rate?: number | null;
  battery?: number | null;
  latitude?: number | null;
  longitude?: number | null;
}

/**
 * Create a valid SmartWatchEventAlert-like input for alert testing
 */
export function createAlertInput(
  overrides: SmartWatchAlertInputOverrides = {},
): SmartWatchEventAlert {
  const getValue = <T>(
    key: keyof SmartWatchAlertInputOverrides,
    defaultValue: T,
  ): T | null | undefined => {
    if (key in overrides) {
      return overrides[key] as T | null | undefined;
    }
    return defaultValue;
  };

  const base: SmartWatchEventAlert = {
    id: getValue('id', 'alert-001') as string,
    event_id: getValue('event_id', 'event-001') as string,
    event_types: getValue('event_types', ['high_temperature']) as string[],
    trigger_time: getValue('trigger_time', '2025-01-15 10:30:00') as string,
    sn: getValue('sn', 'watch-sn-001') as string,
    company_code: getValue('company_code', 'XPC') as string,
    event: null,
    latitude: getValue('latitude', 22.3193) as number | null,
    longitude: getValue('longitude', 114.1694) as number | null,
    mode: null,
    rssi: null,
    battery: getValue('battery', 85) as number | null,
    heart_rate: getValue('heart_rate', 72) as number | null,
    temperature: getValue('temperature', 36.5) as number | null,
    blood_oxygen: null,
    blood_pressure_systolic: null,
    blood_pressure_diastolic: null,
    step_count: null,
    calorie: null,
    distance_travel: null,
    fatigue: null,
    on_body: null,
    watch_off: null,
    helmet_off: null,
    clock_in: null,
    health_abnormal: null,
    area_in: null,
    geo_fence: null,
    standstill: null,
    fall: null,
    sos: null,
    in_boundary: [],
    restricted_zones: [],
    safety_zones: [],
    standstill_est_time: 0,
    location_id: '',
    worker_id: null,
    floor: 0,
    alert_level: getValue('alert_level', 0) as number | null,
  };

  const record = base as unknown as Record<string, unknown>;
  if ('company_code' in overrides && overrides.company_code === undefined)
    delete record.company_code;
  if ('sn' in overrides && overrides.sn === undefined) delete record.sn;

  return base;
}

// =============================================================================
// Measurement Input Factories (SmartWatchEvent-like)
// =============================================================================

export interface SmartWatchMeasurementInputOverrides {
  id?: string;
  timestamp?: Date | string;
  sn?: string;
  company_code?: string;
  heart_rate?: number | null;
  temperature?: number | null;
  battery?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  online_status?: boolean | null;
  systolic?: number | null;
  diastolic?: number | null;
  standstill_est_time?: number;
  location_id?: string;
  worker_id?: string | null;
  step_count?: number | null;
}

/**
 * Create a valid SmartWatchEvent-like input for measurement testing
 */
export function createMeasurementInput(
  overrides: SmartWatchMeasurementInputOverrides = {},
): SmartWatchEvent {
  const base: SmartWatchEvent = {
    id: overrides.id ?? 'event-001',
    timestamp: overrides.timestamp ?? new Date('2025-01-15T10:30:00Z'),
    sn: overrides.sn ?? 'watch-sn-001',
    company_code: overrides.company_code ?? 'XPC',
    event: null,
    latitude: overrides.latitude ?? 22.3193,
    longitude: overrides.longitude ?? 114.1694,
    heart_rate: overrides.heart_rate ?? 72,
    temperature: overrides.temperature ?? 36.5,
    battery: overrides.battery ?? 85,
    online_status: overrides.online_status ?? true,
    systolic: overrides.systolic ?? undefined,
    diastolic: overrides.diastolic ?? undefined,
    step_count: overrides.step_count ?? null,
    calorie: undefined,
    distance_travel: undefined,
    fatigue: undefined,
    on_body: undefined,
    watch_off: undefined,
    helmet_off: undefined,
    clock_in: undefined,
    health_abnormal: undefined,
    area_in: undefined,
    geo_fence: undefined,
    standstill: undefined,
    fall: undefined,
    sos: undefined,
    in_boundary: [],
    restricted_zones: [],
    safety_zones: [],
    standstill_est_time: overrides.standstill_est_time ?? 0,
    location_id: overrides.location_id ?? 'loc-001',
    worker_id: overrides.worker_id ?? null,
  };

  const record = { ...base, ...overrides } as unknown as Record<
    string,
    unknown
  >;
  if ('heart_rate' in overrides && overrides.heart_rate === null)
    record.heart_rate = null;
  if ('heart_rate' in overrides && overrides.heart_rate === undefined)
    delete record.heart_rate;
  if ('temperature' in overrides && overrides.temperature === null)
    record.temperature = null;
  if ('temperature' in overrides && overrides.temperature === undefined)
    delete record.temperature;
  if ('battery' in overrides && overrides.battery === null)
    record.battery = null;
  if ('battery' in overrides && overrides.battery === undefined)
    delete record.battery;
  if ('online_status' in overrides && overrides.online_status === null)
    record.online_status = null;
  if ('online_status' in overrides && overrides.online_status === undefined)
    delete record.online_status;
  if ('latitude' in overrides && overrides.latitude === null)
    record.latitude = null;
  if ('longitude' in overrides && overrides.longitude === null)
    record.longitude = null;

  return record as SmartWatchEvent;
}

// =============================================================================
// Message Buffer Utilities
// =============================================================================

export function createMessage<T>(content: T): { content: Buffer } {
  return {
    content: Buffer.from(JSON.stringify(content)),
  };
}

export function createInvalidJsonMessage(): { content: Buffer } {
  return {
    content: Buffer.from('{ invalid json }'),
  };
}

// =============================================================================
// CIC Payload Assertion Helpers (smart-monitoring-device)
// =============================================================================

export const ISO_8601_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?(Z|[+-]\d{2}:\d{2})$/;

export function assertIso8601(value: unknown, fieldName: string): void {
  expect(typeof value).toBe('string');
  expect(value).toMatch(ISO_8601_REGEX);
}

export function assertSmartMonitoringCategory(category4S: string): void {
  expect(category4S).toBe('smart-monitoring-device');
}

export function assertSmartMonitoringDeviceSn(
  deviceSn: string,
  expectedRawId: string,
): void {
  expect(deviceSn).toBe(`SM.${expectedRawId}`);
}

export function assertValidAlertLevel(alertLevel: number): void {
  expect(alertLevel).toBeGreaterThanOrEqual(0);
  expect(alertLevel).toBeLessThanOrEqual(2);
}

export function assertValidAlertStatus(alertStatus: number): void {
  expect(alertStatus).toBeGreaterThanOrEqual(0);
  expect(alertStatus).toBeLessThanOrEqual(2);
}

export function assertAlertMessageLocales(alertMessage: unknown): void {
  expect(alertMessage).toHaveProperty('en-HK');
  expect(alertMessage).toHaveProperty('zh-HK');
  expect(alertMessage).toHaveProperty('zh-CN');
  const msg = alertMessage as Record<string, string>;
  expect(typeof msg['en-HK']).toBe('string');
  expect(typeof msg['zh-HK']).toBe('string');
  expect(typeof msg['zh-CN']).toBe('string');
}

/**
 * When alertNum is present, assert it is a number; optionally assert value
 */
export function assertAlertNum(
  alertProperties: Record<string, unknown>,
  expectedValue?: number,
): void {
  if (!Object.prototype.hasOwnProperty.call(alertProperties, 'alertNum'))
    return;
  expect(typeof alertProperties.alertNum).toBe('number');
  if (expectedValue !== undefined) {
    expect(alertProperties.alertNum).toBe(expectedValue);
  }
}

/**
 * Assert CIC device payload structure (smart-monitoring-device, Device-001)
 */
export function assertDevicePayloadStructure(
  device: Record<string, unknown>,
): void {
  expect(device).toHaveProperty('category4S');
  assertSmartMonitoringCategory(device.category4S as string);
  expect(device).toHaveProperty('siteId');
  expect(typeof device.siteId).toBe('string');
  expect(device).toHaveProperty('pushAt');
  assertIso8601(device.pushAt, 'pushAt');
  expect(device).toHaveProperty('deviceProperties');
  const dp = device.deviceProperties as Record<string, unknown>;
  expect(dp).toHaveProperty('deviceSn');
  expect(typeof dp.deviceSn).toBe('string');
  expect((dp.deviceSn as string).startsWith('SM.')).toBe(true);
  expect(device).toHaveProperty('worker');
  expect(typeof device.worker).toBe('object');
}

/**
 * Assert CIC alert payload structure (smart-monitoring-device, Alert-001)
 */
export function assertAlertPayloadStructure(
  alert: Record<string, unknown>,
): void {
  expect(alert).toHaveProperty('category4S');
  assertSmartMonitoringCategory(alert.category4S as string);
  expect(alert).toHaveProperty('siteId');
  expect(alert).toHaveProperty('deviceSn');
  expect((alert.deviceSn as string).startsWith('SM.')).toBe(true);
  expect(alert).toHaveProperty('pushAt');
  assertIso8601(alert.pushAt, 'pushAt');
  expect(alert).toHaveProperty('alertProperties');
  const ap = alert.alertProperties as Record<string, unknown>;
  expect(ap).toHaveProperty('alertId');
  expect(ap).toHaveProperty('alertType');
  expect(ap).toHaveProperty('alertLevel');
  expect(ap).toHaveProperty('alertStatus');
  expect(ap).toHaveProperty('alertMessage');
  expect(ap).toHaveProperty('alertTime');
  assertIso8601(ap.alertTime, 'alertTime');
}

/**
 * Assert CIC measurement payload structure (smart-monitoring-device, Measurement-001)
 */
export function assertMeasurementPayloadStructure(
  measurement: Record<string, unknown>,
): void {
  expect(measurement).toHaveProperty('category4S');
  assertSmartMonitoringCategory(measurement.category4S as string);
  expect(measurement).toHaveProperty('siteId');
  expect(measurement).toHaveProperty('deviceSn');
  expect((measurement.deviceSn as string).startsWith('SM.')).toBe(true);
  expect(measurement).toHaveProperty('pushAt');
  assertIso8601(measurement.pushAt, 'pushAt');
  expect(measurement).toHaveProperty('measurements');
  expect(Array.isArray(measurement.measurements)).toBe(true);
}

export interface MetricTypeExpected {
  metricType: string;
  dataType: string;
  unit: string;
  value?: unknown;
}

/**
 * Assert a single metric has correct CMP shape and optional expected mapping
 */
export function assertMetricTypeMapping(
  metric: Record<string, unknown>,
  expected?: MetricTypeExpected,
): void {
  expect(metric).toHaveProperty('metricType');
  expect(metric).toHaveProperty('dataType');
  expect(metric).toHaveProperty('unit');
  expect(metric).toHaveProperty('value');
  expect(metric).toHaveProperty('observedAt');
  assertIso8601(metric.observedAt, 'observedAt');
  if (expected) {
    expect(metric.metricType).toBe(expected.metricType);
    expect(metric.dataType).toBe(expected.dataType);
    expect(metric.unit).toBe(expected.unit);
    if (expected.value !== undefined) {
      expect(metric.value).toEqual(expected.value);
    }
  }
}

// =============================================================================
// Event type → alertType (Appendix H smart-monitoring-device)
// =============================================================================

export const EVENT_TYPE_ALERT_CASES = [
  { event_type: 'high_temperature', expected: 'abnormal-body-temperature' },
  { event_type: 'low_temperature', expected: 'abnormal-body-temperature' },
  { event_type: 'high_heart_rate', expected: 'abnormal-heartbeat' },
  { event_type: 'low_heart_rate', expected: 'abnormal-heartbeat' },
  { event_type: 'low_battery', expected: 'low-battery' },
  { event_type: 'standstill', expected: 'standstill-idling-detection' },
  {
    event_type: 'enter_restricted_zone',
    expected: 'restricted-area Intrusion',
  },
  { event_type: 'sos', expected: 'SOS' },
  { event_type: 'fall', expected: 'fall-detection' },
  // HEALTH_ABNORMAL not in SMART_WATCH_MESSAGE_TO_CMP_ALERT_TYPE; mapper returns others until added
  { event_type: 'health_abnormal', expected: 'others' },
  { event_type: 'worker_missing', expected: 'worker-missing' },
  { event_type: 'crowd_density', expected: 'crowd-density-too high' },
  { event_type: 'watch_off', expected: 'others' },
  { event_type: 'helmet_off', expected: 'others' },
  { event_type: 'unknown_type', expected: 'others' },
] as const;

// =============================================================================
// Site mapping
// =============================================================================

export interface SiteMapping {
  siteId: string;
  cicSiteId?: number;
}

export const DEFAULT_SITE_MAPPING: Record<string, SiteMapping> = {
  XPC: { siteId: 'XPC', cicSiteId: 1001 },
};

export const EMPTY_SITE_MAPPING: Record<string, SiteMapping> = {};
