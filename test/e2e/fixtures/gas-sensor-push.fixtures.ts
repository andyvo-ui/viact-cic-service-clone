/**
 * Gas Sensor (confined-space) Push E2E Test Fixtures
 * CIC SSSS API Framework Baseline v0.12 - confined-space category
 *
 * Provides:
 * - Input data factories (devices, alerts, measurements)
 * - CIC payload assertion helpers for confined-space
 * - Before-scope device creation helper for alerts/measurements
 */
import type { GasDeviceWithMapping } from '../../../src/modules/gas-sensors/entities/gas-device.interface';
import type { GasMeterAlertEvent } from '../../../src/modules/gas-sensors/entities/gas-meter-alert-event.interface';
import type { GasMeterEvent } from '../../../src/modules/gas-sensors/entities/gas-meter-event.interface';
import { CicDeviceCategory } from '../../../src/modules/mcp/enums/device-category.enum';

const CONFINED_SPACE_SHORT_CODE = 'CS';

// =============================================================================
// Device Input Factories (GasDeviceWithMapping)
// =============================================================================

export interface DeviceInputOverrides {
  device_id?: string;
  company_code?: string | null;
  alias?: string | null;
  name?: string | null;
  created_at?: Date | string;
  updated_at?: Date | string;
  parent_type?: string | null;
  longitude?: number | null;
  latitude?: number | null;
}

/**
 * Create a valid GasDeviceWithMapping input for testing
 */
export function createDeviceInput(
  overrides: DeviceInputOverrides = {},
): GasDeviceWithMapping {
  const base = {
    device_id: overrides.device_id ?? 'gas-device-001',
    company_code: overrides.company_code ?? 'XPC',
    alias: overrides.alias ?? null,
    name: overrides.name ?? 'Test Gas Sensor',
    created_at: overrides.created_at ?? new Date('2025-01-01T00:00:00Z'),
    updated_at: overrides.updated_at ?? new Date('2025-01-15T10:30:00Z'),
    parent_type: overrides.parent_type ?? null,
    longitude: overrides.longitude ?? 114.1694,
    latitude: overrides.latitude ?? 22.3193,
  };
  return { ...base, ...overrides } as GasDeviceWithMapping;
}

// =============================================================================
// Alert Input Factories (GasMeterAlertEvent)
// =============================================================================

export interface AlertInputOverrides {
  id?: string;
  event_id?: string;
  messages?: string | string[] | null;
  company_code?: string | null;
  created_at?: Date | string | null;
  updated_at?: Date | string | null;
  break_rule_operator?: string | null;
  break_rule_value?: number | null;
  level?: string;
  source?: string;
  alert_rules?: { fact: string; operator: string; value: number }[];
}

/**
 * Create a valid GasMeterAlertEvent input for testing
 */
export function createAlertInput(
  overrides: AlertInputOverrides = {},
): GasMeterAlertEvent {
  const getValue = <T>(
    key: keyof AlertInputOverrides,
    defaultValue: T,
  ): T | null | undefined => {
    if (key in overrides) {
      return overrides[key] as T | null | undefined;
    }
    return defaultValue;
  };

  const base = {
    id: getValue('id', 'alert-001') as string,
    event_id: getValue('event_id', 'event-001') as string,
    messages: (getValue('messages', ['pm25']) ?? ['pm25']) as string | string[],
    company_code: getValue('company_code', 'XPC') ?? null,
    created_at:
      getValue('created_at', new Date('2025-01-15T10:00:00Z')) ?? null,
    updated_at:
      getValue('updated_at', new Date('2025-01-15T10:30:00Z')) ?? null,
    break_rule_operator: getValue('break_rule_operator', 'greaterThan') ?? null,
    break_rule_value: getValue('break_rule_value', 50) ?? null,
    level: getValue('level', '1') as string,
    source: getValue('source', 'gas-sensor') as string,
    alert_rules: getValue('alert_rules', undefined) ?? undefined,
  };
  return { ...base, ...overrides } as GasMeterAlertEvent;
}

// =============================================================================
// Measurement Input Factories (GasMeterEvent)
// =============================================================================

export interface MeasurementInputOverrides {
  id?: string;
  date_last_seen_utc?: Date | string;
  sn?: string;
  company_code?: string;
  h2s_reading?: number | null;
  co_reading?: number | null;
  o2_reading?: number | null;
  lel_reading?: number | null;
  ch4_reading?: number | null;
  co2_reading?: number | null;
  pm25_reading?: number | null;
  pm10_reading?: number | null;
  temperature_reading?: number | null;
  humidity_reading?: number | null;
  windSpeed_reading?: number | null;
  illuminance_reading?: number | null;
  offline_reading?: number;
  latitude?: number | null;
  longitude?: number | null;
  source?: string;
  ch2o_reading?: number | null;
  so2_reading?: number | null;
  lel_m_reading?: string | null;
}

/**
 * Create a valid GasMeterEvent input for measurement testing
 */
export function createMeasurementInput(
  overrides: MeasurementInputOverrides = {},
): GasMeterEvent {
  const base: GasMeterEvent = {
    id: overrides.id ?? 'event-001',
    date_last_seen_utc:
      overrides.date_last_seen_utc ?? new Date('2025-01-15T10:30:00Z'),
    sn: overrides.sn ?? 'gas-sn-001',
    company_code: overrides.company_code ?? 'XPC',
    h2s_reading: overrides.h2s_reading ?? 0,
    co_reading: overrides.co_reading ?? 0,
    o2_reading: overrides.o2_reading ?? 20.9,
    lel_reading: overrides.lel_reading ?? 0,
    ch4_reading: overrides.ch4_reading ?? 0,
    co2_reading: overrides.co2_reading ?? 400,
    pm25_reading: overrides.pm25_reading ?? 10,
    temperature_reading: overrides.temperature_reading ?? 25,
    ch2o_reading: overrides.ch2o_reading ?? null,
    humidity_reading: overrides.humidity_reading ?? 60,
    so2_reading: overrides.so2_reading ?? null,
    latitude: overrides.latitude ?? null,
    longitude: overrides.longitude ?? null,
    offline_reading: overrides.offline_reading ?? 0,
    source: overrides.source ?? 'e2e',
    lel_m_reading: overrides.lel_m_reading ?? null,
    pm10_reading: overrides.pm10_reading ?? null,
    windSpeed_reading: overrides.windSpeed_reading ?? null,
    illuminance_reading: overrides.illuminance_reading ?? null,
  };
  return { ...base, ...overrides };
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
// Before-scope: Build CIC device payload for CMP (Device-001)
// =============================================================================

export interface SiteMapping {
  siteId: string;
  cicSiteId?: number;
}

/**
 * Build minimal CIC confined-space device payload for POST to CMP.
 * Use in beforeAll of alert/measurement specs to ensure deviceSn exists on CMP.
 */
export function buildCicDevicePayloadForCmp(
  deviceSnRaw: string,
  companyCode: string,
  siteMapping?: SiteMapping | null,
): Record<string, unknown> {
  const deviceSn = `${CONFINED_SPACE_SHORT_CODE}.${deviceSnRaw}`;
  const siteId = siteMapping?.siteId ?? companyCode;
  const pushAt = new Date().toISOString();
  return {
    category4S: CicDeviceCategory.CONFINED_SPACE,
    siteId,
    cicSiteId: siteMapping?.cicSiteId,
    pushAt,
    deviceProperties: {
      deviceSn,
      deviceName: deviceSnRaw,
      locationType: 1,
    },
    additionalProperties: {},
  };
}

/**
 * Create device(s) on CMP in beforeAll by POSTing to /api/v1/devices.
 * Call from alert/measurement specs with the same sn/device_id used in tests.
 */
export async function ensureDevicesOnCmp(
  callCmpApi: (
    endpoint: string,
    method: string,
    data?: unknown,
  ) => Promise<{ status: number; data: unknown }>,
  devices: Array<{ snOrDeviceId: string; companyCode: string }>,
  siteMapping: Record<string, SiteMapping> = DEFAULT_SITE_MAPPING,
): Promise<void> {
  if (devices.length === 0) return;
  const payload = devices.map((d) =>
    buildCicDevicePayloadForCmp(
      d.snOrDeviceId,
      d.companyCode,
      siteMapping[d.companyCode],
    ),
  );
  const res = await callCmpApi('/api/v1/devices', 'POST', payload);
  if (res.status !== 200) {
    throw new Error(
      `Failed to create devices on CMP: ${res.status} ${JSON.stringify(res.data)}`,
    );
  }
  const data = res.data as { code?: number };
  if (data.code !== 10000) {
    throw new Error(`CMP did not return success: ${JSON.stringify(res.data)}`);
  }
}

// =============================================================================
// Mock ClickHouse for Alerts (event_id → GasMeterEvent row)
// =============================================================================

/**
 * Build GasMeterEvent rows keyed by id for ClickHouse mock.
 * Alert mapper queries gas_meter_events WHERE id IN (event_ids) and merges by event_id.
 */
export function buildClickHouseEventRows(
  eventIdToSn: Record<string, string>,
  companyCode = 'XPC',
): GasMeterEvent[] {
  const now = new Date().toISOString();
  return Object.entries(eventIdToSn).map(([eventId, sn]) =>
    createMeasurementInput({
      id: eventId,
      sn,
      company_code: companyCode,
      date_last_seen_utc: now,
    }),
  );
}

// =============================================================================
// CIC Payload Assertion Helpers (confined-space)
// =============================================================================

export const ISO_8601_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?(Z|[+-]\d{2}:\d{2})$/;

export function assertIso8601(value: unknown, _fieldName: string): void {
  expect(typeof value).toBe('string');
  expect(value).toMatch(ISO_8601_REGEX);
}

export function assertConfinedSpaceCategory(category4S: string): void {
  expect(category4S).toBe('confined-space');
}

export function assertCsDeviceSn(
  deviceSn: string,
  expectedRawId: string,
): void {
  expect(deviceSn).toBe(`${CONFINED_SPACE_SHORT_CODE}.${expectedRawId}`);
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

export function assertValidLocationType(locationType: number): void {
  expect([1, 2]).toContain(locationType);
}

/**
 * Assert CIC confined-space device payload structure (Device-001)
 */
export function assertConfinedSpaceDevicePayload(
  device: Record<string, unknown>,
): void {
  expect(device).toHaveProperty('category4S');
  assertConfinedSpaceCategory(device.category4S as string);
  expect(device).toHaveProperty('siteId');
  expect(typeof device.siteId).toBe('string');
  expect(device).toHaveProperty('pushAt');
  assertIso8601(device.pushAt, 'pushAt');
  expect(device).toHaveProperty('deviceProperties');
  const dp = device.deviceProperties as Record<string, unknown>;
  expect(dp).toHaveProperty('deviceSn');
  expect(typeof dp.deviceSn).toBe('string');
  expect((dp.deviceSn as string).startsWith(CONFINED_SPACE_SHORT_CODE)).toBe(
    true,
  );
  if (dp.locationType !== undefined) {
    assertValidLocationType(dp.locationType as number);
  }
}

/**
 * Assert CIC confined-space alert payload structure (Alert-001)
 */
export function assertConfinedSpaceAlertPayload(
  alert: Record<string, unknown>,
): void {
  expect(alert).toHaveProperty('category4S');
  assertConfinedSpaceCategory(alert.category4S as string);
  expect(alert).toHaveProperty('siteId');
  expect(alert).toHaveProperty('deviceSn');
  expect((alert.deviceSn as string).startsWith(CONFINED_SPACE_SHORT_CODE)).toBe(
    true,
  );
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
 * Assert CIC confined-space measurement payload structure (Measurement-001)
 */
export function assertConfinedSpaceMeasurementPayload(
  measurement: Record<string, unknown>,
): void {
  expect(measurement).toHaveProperty('category4S');
  assertConfinedSpaceCategory(measurement.category4S as string);
  expect(measurement).toHaveProperty('siteId');
  expect(measurement).toHaveProperty('deviceSn');
  expect(
    (measurement.deviceSn as string).startsWith(CONFINED_SPACE_SHORT_CODE),
  ).toBe(true);
  expect(measurement).toHaveProperty('pushAt');
  assertIso8601(measurement.pushAt, 'pushAt');
  expect(measurement).toHaveProperty('measurements');
  expect(Array.isArray(measurement.measurements)).toBe(true);
}

export function assertMetricStructure(
  metric: Record<string, unknown>,
  expectedType?: string,
): void {
  expect(metric).toHaveProperty('metricType');
  expect(metric).toHaveProperty('dataType');
  expect(metric).toHaveProperty('value');
  expect(metric).toHaveProperty('unit');
  expect(metric).toHaveProperty('observedAt');
  assertIso8601(metric.observedAt, 'observedAt');
  if (expectedType) {
    expect(metric.metricType).toBe(expectedType);
  }
}

// =============================================================================
// Alert messages → alertType (CIC confined-space Appendix E)
// =============================================================================

export const ALERT_MESSAGE_TO_TYPE_CASES = [
  { messages: ['humidity'], expected: 'humidity-alert' },
  { messages: ['temperature'], expected: 'temperature-alert' },
  { messages: ['co'], expected: 'co-alert' },
  { messages: ['co2'], expected: 'co2-alert' },
  { messages: ['o2'], expected: 'o2-alert' },
  { messages: ['ch2o'], expected: 'hcho-alert' },
  { messages: ['hcho'], expected: 'hcho-alert' },
  { messages: ['tvoc'], expected: 'tvoc-alert' },
  { messages: ['pm25'], expected: 'pm25-alert' },
  { messages: ['pm2'], expected: 'pm25-alert' },
  { messages: ['pm10'], expected: 'pm10-alert' },
  { messages: ['h2c'], expected: 'h2c-alert' },
  { messages: ['ch4'], expected: 'ch4-alert' },
  { messages: ['windspeed'], expected: 'windSpeed' },
  { messages: ['wind_speed'], expected: 'windSpeed' },
  { messages: ['lel'], expected: 'lel' },
  { messages: ['illuminance'], expected: 'Illuminance' },
  { messages: ['unknown'], expected: 'others' },
  { messages: [], expected: 'others' },
] as const;

/** Cases for null/undefined messages (expected alertType: others) */
export const ALERT_MESSAGES_NULL_UNDEFINED_CASES: Array<{
  messages: string | string[] | null | undefined;
  expected: string;
}> = [
  { messages: null, expected: 'others' },
  { messages: undefined, expected: 'others' },
];

// =============================================================================
// Site mapping
// =============================================================================

export const DEFAULT_SITE_MAPPING: Record<string, SiteMapping> = {
  XPC: { siteId: 'XPC', cicSiteId: 1001 },
};

export const EMPTY_SITE_MAPPING: Record<string, SiteMapping> = {};
