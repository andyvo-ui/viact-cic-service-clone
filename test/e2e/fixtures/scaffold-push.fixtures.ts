/**
 * Scaffold Push E2E Test Fixtures
 * CIC SSSS API Framework Baseline v0.12 - scaffold-coupler category
 *
 * Provides:
 * - Mock input data factories (devices, measurements)
 * - CMP mock setup utilities
 * - CIC payload assertion helpers
 */
import ScaffoldDevice from '../../../src/modules/scaffold/entities/scaffold-device.entity';
import ScaffoldAlert from '../../../src/modules/scaffold/entities/scaffold-alert.entity';
import { ScaffoldDeviceStatus } from '../../../src/modules/scaffold/enums/ScaffoldDeviceStatus';

// =============================================================================
// Device Input Factories (ScaffoldDevice)
// =============================================================================

export interface DeviceInputOverrides {
  id?: string;
  device_id?: string;
  company_code?: string | null;
  status?: ScaffoldDeviceStatus;
  name?: string | null;
  location?: string | null;
  sensor_number?: number | null;
  battery_percentage?: number | null;
  temperature?: number | null;
  humidity?: number | null;
  air_pressure?: number | null;
  latest_inclination?: number | null;
  normal_inclination?: number | null;
  deviation?: number | null;
  last_data_timestamp?: Date | null;
  created_at?: Date;
  updated_at?: Date;
}

/**
 * Create a valid ScaffoldDevice input for testing
 */
export function createDeviceInput(
  overrides: DeviceInputOverrides = {},
): ScaffoldDevice {
  const base = {
    id: overrides.id ?? 'scaffold-device-001',
    device_id: overrides.device_id ?? 'device-001',
    company_code: overrides.company_code ?? 'XPC',
    status: overrides.status ?? ScaffoldDeviceStatus.NORMAL,
    name: overrides.name ?? 'Test Scaffold Device',
    location: overrides.location ?? 'Location A',
    sensor_number: overrides.sensor_number ?? 1,
    battery_percentage: overrides.battery_percentage ?? 80,
    temperature: overrides.temperature ?? 25.5,
    humidity: overrides.humidity ?? 60,
    air_pressure: overrides.air_pressure ?? 101325,
    latest_inclination: overrides.latest_inclination ?? 0,
    normal_inclination: overrides.normal_inclination ?? 0,
    deviation: overrides.deviation ?? 0,
    last_data_timestamp:
      overrides.last_data_timestamp ?? new Date('2025-01-15T10:30:00Z'),
    created_at: overrides.created_at ?? new Date('2025-01-01T00:00:00Z'),
    updated_at: overrides.updated_at ?? new Date('2025-01-15T10:30:00Z'),
  };
  return { ...base, ...overrides } as ScaffoldDevice;
}

// =============================================================================
// Measurement Input Factories (ScaffoldAlert - used as measurements)
// =============================================================================

export interface MeasurementInputOverrides {
  id?: string;
  device_id?: string;
  company_code?: string | null;
  scaffold_device_id?: string;
  status?: ScaffoldDeviceStatus;
  angle?: number | null;
  angle_deviation?: number | null;
  normal_angle?: number | null;
  battery_percentage?: number | null;
  pressure?: number | null;
  humidity?: number | null;
  temperature?: number | null;
  timestamp?: Date;
}

/**
 * Create a valid ScaffoldAlert input for measurement testing
 */
export function createMeasurementInput(
  overrides: MeasurementInputOverrides = {},
): ScaffoldAlert {
  const base: ScaffoldAlert = {
    id: overrides.id ?? 'scaffold-alert-001',
    device_id: overrides.device_id ?? 'device-001',
    company_code: overrides.company_code ?? 'XPC',
    scaffold_device_id: overrides.scaffold_device_id ?? 'scaffold-device-001',
    status: overrides.status ?? ScaffoldDeviceStatus.NORMAL,
    angle: overrides.angle ?? 0,
    angle_deviation: overrides.angle_deviation ?? 0,
    normal_angle: overrides.normal_angle ?? 0,
    battery_percentage: overrides.battery_percentage ?? 80,
    pressure: overrides.pressure ?? 101325,
    humidity: overrides.humidity ?? 60,
    temperature: overrides.temperature ?? 25.5,
    timestamp: overrides.timestamp ?? new Date('2025-01-15T10:30:00Z'),
    created_at: new Date('2025-01-15T10:30:00Z'),
    updated_at: new Date('2025-01-15T10:30:00Z'),
  };

  // Handle explicit null/undefined cases
  const record = base as unknown as Record<string, unknown>;
  if ('angle' in overrides && overrides.angle === null) record.angle = null;
  if ('angle' in overrides && overrides.angle === undefined)
    delete record.angle;
  if ('angle_deviation' in overrides && overrides.angle_deviation === null)
    record.angle_deviation = null;
  if ('angle_deviation' in overrides && overrides.angle_deviation === undefined)
    delete record.angle_deviation;
  if (
    'battery_percentage' in overrides &&
    overrides.battery_percentage === null
  )
    record.battery_percentage = null;
  if (
    'battery_percentage' in overrides &&
    overrides.battery_percentage === undefined
  )
    delete record.battery_percentage;
  if ('temperature' in overrides && overrides.temperature === null)
    record.temperature = null;
  if ('temperature' in overrides && overrides.temperature === undefined)
    delete record.temperature;
  if ('humidity' in overrides && overrides.humidity === null)
    record.humidity = null;
  if ('humidity' in overrides && overrides.humidity === undefined)
    delete record.humidity;
  if ('pressure' in overrides && overrides.pressure === null)
    record.pressure = null;
  if ('pressure' in overrides && overrides.pressure === undefined)
    delete record.pressure;
  if ('normal_angle' in overrides && overrides.normal_angle === null)
    record.normal_angle = null;
  if ('normal_angle' in overrides && overrides.normal_angle === undefined)
    delete record.normal_angle;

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
 * Assert deviceSn follows SC.{device_id} encoding
 */
export function assertScaffoldDeviceSn(
  deviceSn: string,
  expectedId: string,
): void {
  expect(deviceSn).toBe(`SC.${expectedId}`);
}

/**
 * Assert category4S is scaffold-coupler
 */
export function assertScaffoldCategory(category4S: string): void {
  expect(category4S).toBe('scaffold-coupler');
}

/**
 * Assert deviceType is within valid range (0-3)
 * 0: Unknown, 1: 兩分, 2: 七仔, 3: 吊繩
 */
export function assertValidDeviceType(deviceType: number): void {
  expect(deviceType).toBeGreaterThanOrEqual(0);
  expect(deviceType).toBeLessThanOrEqual(3);
}

/**
 * Assert CIC device payload structure (Appendix B scaffold-coupler)
 */
export function assertDevicePayloadStructure(
  device: Record<string, unknown>,
): void {
  // Required fields
  expect(device).toHaveProperty('category4S');
  assertScaffoldCategory(device.category4S as string);
  expect(device).toHaveProperty('siteId');
  expect(typeof device.siteId).toBe('string');
  expect(device).toHaveProperty('pushAt');
  assertIso8601(device.pushAt, 'pushAt');
  expect(device).toHaveProperty('deviceProperties');
  expect(typeof device.deviceProperties).toBe('object');

  const dp = device.deviceProperties as Record<string, unknown>;
  expect(dp).toHaveProperty('deviceSn');
  expect(typeof dp.deviceSn).toBe('string');
  expect(dp.deviceSn).toMatch(/^SC\./);
  expect(dp).toHaveProperty('deviceName');
  expect(typeof dp.deviceName).toBe('string');
  expect(dp).toHaveProperty('deviceType');
  expect(typeof dp.deviceType).toBe('number');
  assertValidDeviceType(dp.deviceType as number);
  expect(dp).toHaveProperty('direction');
  expect(typeof dp.direction).toBe('string');
  expect(dp).toHaveProperty('expirationTime');
  assertIso8601(dp.expirationTime, 'expirationTime');
}

/**
 * Assert CIC measurement payload structure (Appendix D scaffold-coupler)
 */
export function assertMeasurementPayloadStructure(
  measurement: Record<string, unknown>,
): void {
  // Required fields
  expect(measurement).toHaveProperty('category4S');
  assertScaffoldCategory(measurement.category4S as string);
  expect(measurement).toHaveProperty('siteId');
  expect(typeof measurement.siteId).toBe('string');
  expect(measurement).toHaveProperty('deviceSn');
  expect(typeof measurement.deviceSn).toBe('string');
  expect(measurement.deviceSn).toMatch(/^SC\./);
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
// Company Service Mock
// =============================================================================

export interface SiteMapping {
  siteId: string;
  cicSiteId?: number;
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
