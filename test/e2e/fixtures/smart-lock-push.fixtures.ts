/**
 * Smart Lock Push E2E Test Fixtures
 * CIC SSSS API Framework Baseline v0.12 - lock-key category
 *
 * Provides:
 * - Mock input data factories (devices, alerts, measurements)
 * - CMP mock setup utilities
 * - CIC payload assertion helpers
 */
import { SmartLockDeviceInfo } from '../../../src/modules/smart-locks/entities/smart_lock_device_info.entity';
import { SmartLockAlertEvent } from '../../../src/modules/smart-locks/entities/smart-lock-alert-event.interface';
import { SmartLockEvent } from '../../../src/modules/smart-locks/entities/smart-lock-event.interface';

// =============================================================================
// Device Input Factories (SmartLockDeviceInfo)
// =============================================================================

export interface DeviceInputOverrides {
  id?: string;
  name?: string | null;
  description?: string | null;
  type?: string | null;
  company_code?: string | null;
  longitude?: number | null;
  latitude?: number | null;
  loc_type?: number | null;
  lock_status?: boolean | null;
  updated_at?: Date;
}

/**
 * Create a valid SmartLockDeviceInfo input for testing
 */
export function createDeviceInput(
  overrides: DeviceInputOverrides = {},
): SmartLockDeviceInfo {
  const base = {
    id: overrides.id ?? 'device-001',
    name: overrides.name ?? 'Test Smart Lock',
    description: overrides.description ?? 'Test description',
    type: overrides.type ?? 'wifi_lock',
    company_code: overrides.company_code ?? 'XPC',
    longitude: overrides.longitude ?? 114.1694,
    latitude: overrides.latitude ?? 22.3193,
    loc_type: overrides.loc_type ?? 1,
    lock_status: overrides.lock_status ?? true,
    created_at: new Date('2025-01-01T00:00:00Z'),
    updated_at: overrides.updated_at ?? new Date('2025-01-15T10:30:00Z'),
  };
  return { ...base, ...overrides } as SmartLockDeviceInfo;
}

// =============================================================================
// Alert Input Factories (SmartLockAlertEvent)
// =============================================================================

export interface AlertInputOverrides {
  id?: string;
  asset_id?: string | null;
  company_code?: string | null;
  gateway_id?: string | null;
  alarm_type?: number | null;
  datetime?: Date | string;
  longitude?: number | null;
  latitude?: number | null;
  speed?: number | null;
  mileage?: number | null;
  cells?: string | null;
  describe?: string | null;
  file_index?: string | null;
}

/**
 * Create a valid SmartLockAlertEvent input for testing
 */
export function createAlertInput(
  overrides: AlertInputOverrides = {},
): SmartLockAlertEvent {
  // Use 'in' check to determine if key was explicitly provided
  const getValue = <T>(
    key: keyof AlertInputOverrides,
    defaultValue: T,
  ): T | null | undefined => {
    if (key in overrides) {
      return overrides[key] as T | null | undefined;
    }
    return defaultValue;
  };

  const base: SmartLockAlertEvent = {
    id: getValue('id', 'alert-001') as string,
    asset_id: getValue('asset_id', 'device-001') as string,
    company_code: getValue('company_code', 'XPC') as string,
    gateway_id: getValue('gateway_id', 'gateway-001') as string | null,
    alarm_type: getValue('alarm_type', 45) as number, // LOW_BATTERY
    datetime: getValue('datetime', new Date('2025-01-15T10:30:00Z')) as
      | Date
      | string,
    longitude: getValue('longitude', 114.1694) as number | null,
    latitude: getValue('latitude', 22.3193) as number | null,
    speed: getValue('speed', 0) as number | null,
    mileage: getValue('mileage', 100) as number | null,
    cells: getValue('cells', null) as string | null,
    describe: getValue('describe', 'Test alert description') as string | null,
    file_index: getValue('file_index', null) as string | null,
  };

  // Handle explicit undefined cases (only when key is explicitly provided)
  const record = base as unknown as Record<string, unknown>;
  if ('asset_id' in overrides && overrides.asset_id === undefined)
    delete record.asset_id;
  if ('company_code' in overrides && overrides.company_code === undefined)
    delete record.company_code;
  if ('alarm_type' in overrides && overrides.alarm_type === undefined)
    delete record.alarm_type;

  return base;
}

// =============================================================================
// Measurement Input Factories (SmartLockEvent)
// =============================================================================

export interface MeasurementInputOverrides {
  id?: string;
  asset_id?: string;
  company_code?: string;
  event_type?: string;
  unlock_type?: string | null;
  datetime?: Date | string;
  longitude?: number | null;
  latitude?: number | null;
  speed?: number | null;
  mileage?: number | null;
  cells?: string | null;
  card?: string | null;
  password?: string | null;
  battery?: number | null;
  signal_strength?: number | null;
  lock_status?: boolean | null;
  online_status?: boolean | null;
}

/**
 * Create a valid SmartLockEvent input for measurement testing
 */
export function createMeasurementInput(
  overrides: MeasurementInputOverrides = {},
): SmartLockEvent {
  const base: SmartLockEvent = {
    id: overrides.id ?? 'event-001',
    asset_id: overrides.asset_id ?? 'device-001',
    company_code: overrides.company_code ?? 'XPC',
    event_type: overrides.event_type ?? 'unlock',
    unlock_type: overrides.unlock_type ?? 'card_unlock',
    datetime: overrides.datetime ?? new Date('2025-01-15T10:30:00Z'),
    longitude: overrides.longitude ?? 114.1694,
    latitude: overrides.latitude ?? 22.3193,
    speed: overrides.speed ?? 0,
    mileage: overrides.mileage ?? 100,
    cells: overrides.cells ?? null,
    card: overrides.card ?? 'John Doe',
    password: overrides.password ?? null,
    battery: overrides.battery ?? 85,
    signal_strength: overrides.signal_strength ?? 90,
    lock_status: overrides.lock_status ?? false,
    online_status: overrides.online_status ?? true,
  };

  // Handle explicit null/undefined cases (only when key is explicitly provided)
  const record = base as unknown as Record<string, unknown>;
  if ('battery' in overrides && overrides.battery === null)
    record.battery = null;
  if ('battery' in overrides && overrides.battery === undefined)
    delete record.battery;
  if ('signal_strength' in overrides && overrides.signal_strength === null)
    record.signal_strength = null;
  if ('signal_strength' in overrides && overrides.signal_strength === undefined)
    delete record.signal_strength;
  if ('lock_status' in overrides && overrides.lock_status === null)
    record.lock_status = null;
  if ('lock_status' in overrides && overrides.lock_status === undefined)
    delete record.lock_status;
  if ('online_status' in overrides && overrides.online_status === null)
    record.online_status = null;
  if ('online_status' in overrides && overrides.online_status === undefined)
    delete record.online_status;

  return base;
}

// =============================================================================
// Message Buffer Utilities
// =============================================================================

/**
 * Create a RabbitMQ-style message with JSON content buffer
 */
export function createMessage<T>(content: T): { content: Buffer } {
  return {
    content: Buffer.from(JSON.stringify(content)),
  };
}

/**
 * Create an invalid JSON message for error testing
 */
export function createInvalidJsonMessage(): { content: Buffer } {
  return {
    content: Buffer.from('{ invalid json }'),
  };
}

// =============================================================================
// CMP Mock Utilities
// =============================================================================

/**
 * Standard CMP success response
 */
export const CMP_SUCCESS_RESPONSE = {
  code: 10000,
  msg: 'success',
  data: null,
};

/**
 * Create a mock CmpOAuthService.callApi function
 */
export function createMockCallApi(): jest.Mock {
  return jest.fn().mockResolvedValue(CMP_SUCCESS_RESPONSE);
}

// =============================================================================
// CIC Payload Assertion Helpers
// =============================================================================

/**
 * ISO 8601 timestamp regex with timezone
 */
export const ISO_8601_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?(Z|[+-]\d{2}:\d{2})$/;

/**
 * Assert value is ISO 8601 timestamp
 */
export function assertIso8601(value: unknown, fieldName: string): void {
  expect(typeof value).toBe('string');
  expect(value).toMatch(ISO_8601_REGEX);
}

/**
 * Assert deviceSn follows LK.{id} encoding
 */
export function assertLockKeyDeviceSn(
  deviceSn: string,
  expectedId: string,
): void {
  expect(deviceSn).toBe(`LK.${expectedId}`);
}

/**
 * Assert category4S is lock-key
 */
export function assertLockKeyCategory(category4S: string): void {
  expect(category4S).toBe('lock-key');
}

/**
 * Assert lockType is within valid range (1-5)
 */
export function assertValidLockType(lockType: number): void {
  expect(lockType).toBeGreaterThanOrEqual(1);
  expect(lockType).toBeLessThanOrEqual(5);
}

/**
 * Assert blnState is within valid range (1-3)
 */
export function assertValidBlnState(blnState: number): void {
  expect(blnState).toBeGreaterThanOrEqual(1);
  expect(blnState).toBeLessThanOrEqual(3);
}

/**
 * Assert locationType is within valid range (1-2)
 */
export function assertValidLocationType(locationType: number): void {
  expect(locationType).toBeGreaterThanOrEqual(1);
  expect(locationType).toBeLessThanOrEqual(2);
}

/**
 * Assert alertLevel is within valid range (0-2)
 */
export function assertValidAlertLevel(alertLevel: number): void {
  expect(alertLevel).toBeGreaterThanOrEqual(0);
  expect(alertLevel).toBeLessThanOrEqual(2);
}

/**
 * Assert alertStatus is within valid range (0-2)
 */
export function assertValidAlertStatus(alertStatus: number): void {
  expect(alertStatus).toBeGreaterThanOrEqual(0);
  expect(alertStatus).toBeLessThanOrEqual(2);
}

/**
 * Assert alertMessage has required locales
 */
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
 * Assert CIC device payload structure (Appendix B lock-key)
 */
export function assertDevicePayloadStructure(
  device: Record<string, unknown>,
): void {
  // Required fields
  expect(device).toHaveProperty('category4S');
  assertLockKeyCategory(device.category4S as string);
  expect(device).toHaveProperty('siteId');
  expect(typeof device.siteId).toBe('string');
  expect(device).toHaveProperty('pushAt');
  assertIso8601(device.pushAt, 'pushAt');
  expect(device).toHaveProperty('deviceProperties');
  expect(typeof device.deviceProperties).toBe('object');

  const dp = device.deviceProperties as Record<string, unknown>;
  expect(dp).toHaveProperty('deviceSn');
  expect(typeof dp.deviceSn).toBe('string');
  expect(dp.deviceSn).toMatch(/^LK\./);
}

/**
 * Assert CIC alert payload structure (Appendix E lock-key)
 */
export function assertAlertPayloadStructure(
  alert: Record<string, unknown>,
): void {
  // Required fields
  expect(alert).toHaveProperty('category4S');
  assertLockKeyCategory(alert.category4S as string);
  expect(alert).toHaveProperty('siteId');
  expect(typeof alert.siteId).toBe('string');
  expect(alert).toHaveProperty('deviceSn');
  expect(typeof alert.deviceSn).toBe('string');
  expect(alert.deviceSn).toMatch(/^LK\./);
  expect(alert).toHaveProperty('pushAt');
  assertIso8601(alert.pushAt, 'pushAt');
  expect(alert).toHaveProperty('alertProperties');
  expect(typeof alert.alertProperties).toBe('object');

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
 * Assert CIC measurement payload structure (Appendix D lock-key)
 */
export function assertMeasurementPayloadStructure(
  measurement: Record<string, unknown>,
): void {
  // Required fields
  expect(measurement).toHaveProperty('category4S');
  assertLockKeyCategory(measurement.category4S as string);
  expect(measurement).toHaveProperty('siteId');
  expect(typeof measurement.siteId).toBe('string');
  expect(measurement).toHaveProperty('deviceSn');
  expect(typeof measurement.deviceSn).toBe('string');
  expect(measurement.deviceSn).toMatch(/^LK\./);
  expect(measurement).toHaveProperty('pushAt');
  assertIso8601(measurement.pushAt, 'pushAt');
  expect(measurement).toHaveProperty('measurements');
  expect(Array.isArray(measurement.measurements)).toBe(true);
}

/**
 * Assert measurement metric structure
 */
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
// Lock Type Test Cases
// =============================================================================

export const LOCK_TYPE_CASES = [
  { input: 'wifi_lock', expected: 1, description: 'WiFi lock' },
  { input: 'bluetooth_lock', expected: 2, description: 'Bluetooth lock' },
  { input: '4g_lock', expected: 3, description: '4G lock' },
  { input: 'lora_lock', expected: 4, description: 'LoRa lock' },
  { input: 'other_lock', expected: 5, description: 'Other lock' },
  {
    input: 'unknown_type',
    expected: 5,
    description: 'Unknown type defaults to 5',
  },
  { input: null, expected: 5, description: 'Null defaults to 5' },
  { input: undefined, expected: 5, description: 'Undefined defaults to 5' },
] as const;

// =============================================================================
// Alert Type Test Cases (CIC Appendix E lock-key)
// =============================================================================

export const ALERT_TYPE_CASES = [
  { alarm_type: 45, expected: 'low-battery', description: 'Low battery' },
  {
    alarm_type: 42,
    expected: 'unlock-for-long-time',
    description: 'Unlock for long time',
  },
  {
    alarm_type: 40,
    expected: 'lock-damaged',
    description: 'Lock damaged (rope cut)',
  },
  {
    alarm_type: 43,
    expected: 'failed-to-unlock',
    description: 'Failed to unlock',
  },
  {
    alarm_type: 44,
    expected: 'others',
    description: 'Invalid card (mapped to others)',
  },
  {
    alarm_type: 46,
    expected: 'open-main-unit',
    description: 'Open main unit (back cover)',
  },
  {
    alarm_type: 41,
    expected: 'motor-abnormality',
    description: 'Motor abnormality',
  },
  {
    alarm_type: 47,
    expected: 'others',
    description: 'Card lock (mapped to others)',
  },
  {
    alarm_type: 999,
    expected: 'others',
    description: 'Unknown type defaults to others',
  },
  // Note: mapAlarmTypeToAlertType returns String(AlertType.OTHERS) = "999" for null/undefined
  {
    alarm_type: null,
    expected: '999',
    description: 'Null defaults to 999 (OTHERS constant)',
  },
  {
    alarm_type: undefined,
    expected: '999',
    description: 'Undefined defaults to 999 (OTHERS constant)',
  },
] as const;

// =============================================================================
// Company Service Mock
// =============================================================================

export interface SiteMapping {
  siteId: string;
  cicSiteId?: number;
}

/**
 * Create a mock CompanyService.findAndMapCompanyCodeWithCicSiteId
 */
export function createMockCompanyService(
  mappings: Record<string, SiteMapping> = {},
): { findAndMapCompanyCodeWithCicSiteId: jest.Mock } {
  return {
    findAndMapCompanyCodeWithCicSiteId: jest.fn().mockResolvedValue(mappings),
  };
}

/**
 * Default site mapping for XPC
 */
export const DEFAULT_SITE_MAPPING: Record<string, SiteMapping> = {
  XPC: { siteId: 'XPC', cicSiteId: 1001 },
};

/**
 * Empty site mapping (fallback behavior)
 */
export const EMPTY_SITE_MAPPING: Record<string, SiteMapping> = {};
