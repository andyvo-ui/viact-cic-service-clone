/**
 * MEWP Push E2E Test Fixtures
 * CIC SSSS API Framework Baseline v0.12 - mewp category
 *
 * Provides:
 * - Mock input data factories (devices, alerts)
 * - CMP mock setup utilities
 * - CIC payload assertion helpers
 */
import MewpDevice from '../../../src/modules/mewp/entities/mewp-device.entity';
import MewpAlert from '../../../src/modules/mewp/entities/mewp-alert.entity';
import { MewpAlertType } from '../../../src/modules/mewp/enums/mewp-alert-type.enum';
import { MewpAlertLevel } from '../../../src/modules/mewp/enums/mewp-alert-level.enum';
import { MewpAlertStatus } from '../../../src/modules/mewp/enums/mewp-alert-status.enum';

// =============================================================================
// Device Input Factories (MewpDevice)
// =============================================================================

export interface DeviceInputOverrides {
  id?: string;
  company_code?: string | null;
  device_id?: string | null;
  name?: string | null;
  remark?: string | null;
  created_at?: Date;
  updated_at?: Date;
}

/**
 * Create a valid MewpDevice input for testing
 */
export function createDeviceInput(
  overrides: DeviceInputOverrides = {},
): MewpDevice {
  const base = {
    id: overrides.id ?? 'mewp-device-001',
    company_code: overrides.company_code ?? 'XPC',
    device_id: overrides.device_id ?? 'device-001',
    name: overrides.name ?? 'Test MEWP Device',
    remark: overrides.remark ?? 'Test remark',
    created_at: overrides.created_at ?? new Date('2025-01-01T00:00:00Z'),
    updated_at: overrides.updated_at ?? new Date('2025-01-15T10:30:00Z'),
  };
  return { ...base, ...overrides } as MewpDevice;
}

// =============================================================================
// Alert Input Factories (MewpAlert)
// =============================================================================

export interface AlertInputOverrides {
  id?: string;
  company_code?: string | null;
  device_id?: string | null;
  mewp_id?: string | null;
  type?: MewpAlertType;
  level?: MewpAlertLevel;
  status?: MewpAlertStatus;
  message?: string | null;
  timestamp?: Date;
  notify_recipient_name?: string | null;
  notify_recipient_phone?: string | null;
}

/**
 * Create a valid MewpAlert input for testing
 */
export function createAlertInput(
  overrides: AlertInputOverrides = {},
): MewpAlert {
  const base: MewpAlert = {
    id: overrides.id ?? 'alert-001',
    company_code: overrides.company_code ?? 'XPC',
    device_id: overrides.device_id ?? 'device-001',
    mewp_id: overrides.mewp_id ?? 'mewp-device-001',
    type: overrides.type ?? MewpAlertType.LOW_BATTERY,
    level: overrides.level ?? MewpAlertLevel.NOTIFICATION,
    status: overrides.status ?? MewpAlertStatus.UNPROCESSED,
    message: overrides.message ?? 'Test alert message',
    timestamp: overrides.timestamp ?? new Date('2025-01-15T10:30:00Z'),
    notify_recipient_name: overrides.notify_recipient_name ?? null,
    notify_recipient_phone: overrides.notify_recipient_phone ?? null,
    created_at: new Date('2025-01-15T10:30:00Z'),
    updated_at: new Date('2025-01-15T10:30:00Z'),
  };

  return { ...base, ...overrides } as MewpAlert;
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
 * Assert category4S is mewp
 */
export function assertMewpCategory(category4S: string): void {
  expect(category4S).toBe('mewp');
}

/**
 * Assert deviceSn is encoded as MW.{device_id}
 */
export function assertMewpDeviceSn(
  deviceSn: string,
  expectedDeviceId: string,
): void {
  expect(deviceSn).toBe(`MW.${expectedDeviceId}`);
}

/**
 * Assert CIC device payload structure (Appendix B mewp)
 */
export function assertDevicePayloadStructure(
  device: Record<string, unknown>,
): void {
  // Required fields
  expect(device).toHaveProperty('category4S');
  assertMewpCategory(device.category4S as string);
  expect(device).toHaveProperty('siteId');
  expect(typeof device.siteId).toBe('string');
  expect(device).toHaveProperty('pushAt');
  assertIso8601(device.pushAt, 'pushAt');
  expect(device).toHaveProperty('deviceProperties');
  expect(typeof device.deviceProperties).toBe('object');

  const dp = device.deviceProperties as Record<string, unknown>;
  expect(dp).toHaveProperty('deviceSn');
  expect(typeof dp.deviceSn).toBe('string');
  expect(dp.deviceSn).toMatch(/^MW\./);
  expect(dp).toHaveProperty('deviceName');
  expect(typeof dp.deviceName).toBe('string');
}

/**
 * Assert CIC alert payload structure (Appendix E mewp)
 */
export function assertAlertPayloadStructure(
  alert: Record<string, unknown>,
): void {
  // Required fields
  expect(alert).toHaveProperty('category4S');
  assertMewpCategory(alert.category4S as string);
  expect(alert).toHaveProperty('siteId');
  expect(typeof alert.siteId).toBe('string');
  expect(alert).toHaveProperty('deviceSn');
  expect(typeof alert.deviceSn).toBe('string');
  expect(alert.deviceSn).toMatch(/^MW\./);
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
 * Assert alertType is valid for mewp
 * According to CIC docs Appendix E:
 * - low-battery
 * - obstacles
 * - stop-at-top
 * - others
 */
export function assertValidAlertType(alertType: string): void {
  const validTypes = [
    MewpAlertType.LOW_BATTERY,
    MewpAlertType.OBSTACLES,
    MewpAlertType.STOP_AT_TOP,
    MewpAlertType.OTHERS,
  ];
  expect(validTypes).toContain(alertType);
}

// =============================================================================
// Alert Type Test Cases (CIC Appendix E mewp)
// =============================================================================

export const ALERT_TYPE_CASES = [
  {
    type: MewpAlertType.LOW_BATTERY,
    description: 'Low battery alert',
  },
  {
    type: MewpAlertType.OBSTACLES,
    description: 'Obstacles alert',
  },
  {
    type: MewpAlertType.STOP_AT_TOP,
    description: 'Stop at top alert',
  },
  {
    type: MewpAlertType.OTHERS,
    description: 'Others alert',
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
 * Default site mapping for XPC
 */
export const DEFAULT_SITE_MAPPING: Record<string, SiteMapping> = {
  XPC: { siteId: 'XPC', cicSiteId: 1001 },
};

/**
 * Empty site mapping (fallback behavior)
 */
export const EMPTY_SITE_MAPPING: Record<string, SiteMapping> = {};
