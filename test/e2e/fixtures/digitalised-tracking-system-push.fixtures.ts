/**
 * Digitalised Tracking System Push E2E Test Fixtures
 * CIC SSSS API Framework Baseline v0.12 - digitalised-tracking-system category
 *
 * Provides:
 * - Mock input data factories (software/inventory, alerts)
 * - CMP mock setup utilities
 * - CIC payload assertion helpers
 */
import Inventory from '../../../src/modules/digitalized-tracking-system/entities/inventory.entity';
import InventoryAlert from '../../../src/modules/digitalized-tracking-system/entities/inventory-alert.entity';
import { INVENTORY_STATUS } from '../../../src/modules/digitalized-tracking-system/entities/inventory.entity';
import { InventoryAlertType } from '../../../src/modules/digitalized-tracking-system/entities/inventory-alert.entity';

// =============================================================================
// Software Input Factories (Inventory)
// =============================================================================

export interface SoftwareInputOverrides {
  id?: string;
  equipmentId?: string;
  company_code?: string | null;
  status?: string;
  category?: string | null;
  examination?: string | null;
  document_ids?: string[];
  cert_from?: Date | null;
  cert_to?: Date | null;
  last_maintenance_date?: Date | null;
  enable_reminder?: boolean;
  longitude?: number | null;
  latitude?: number | null;
  created_at?: Date;
  updated_at?: Date;
}

/**
 * Create a valid Inventory input for testing
 */
export function createSoftwareInput(
  overrides: SoftwareInputOverrides = {},
): Inventory {
  const base = {
    id: overrides.id ?? 'inventory-001',
    equipmentId: overrides.equipmentId ?? 'equipment-001',
    company_code: overrides.company_code ?? 'XPC',
    status: overrides.status ?? INVENTORY_STATUS.CHECKING_REQUIRED,
    category: overrides.category ?? 'forklift',
    examination: overrides.examination ?? 'Test examination',
    document_ids: overrides.document_ids ?? [],
    cert_from: overrides.cert_from ?? new Date('2025-01-01T00:00:00Z'),
    cert_to: overrides.cert_to ?? new Date('2025-12-31T23:59:59Z'),
    last_maintenance_date:
      overrides.last_maintenance_date ?? new Date('2025-01-01T00:00:00Z'),
    enable_reminder: overrides.enable_reminder ?? true,
    longitude: overrides.longitude ?? 114.1694,
    latitude: overrides.latitude ?? 22.3193,
    created_at: overrides.created_at ?? new Date('2025-01-01T00:00:00Z'),
    updated_at: overrides.updated_at ?? new Date('2025-01-15T10:30:00Z'),
  };
  return { ...base, ...overrides } as Inventory;
}

// =============================================================================
// Alert Input Factories (InventoryAlert)
// =============================================================================

export interface AlertInputOverrides {
  id?: string;
  inventoryId?: string;
  alert_type?: string;
  title?: string;
  message?: string;
  company_code?: string | null;
  equipmentId?: string | null;
  category?: string | null;
  status?: string | null;
  reminder_time?: number | null;
  reminder_type?: string | null;
  cert_from?: Date | null;
  cert_to?: Date | null;
  created_at?: Date;
  updated_at?: Date;
}

/**
 * Create a valid InventoryAlert input for testing
 */
export function createAlertInput(
  overrides: AlertInputOverrides = {},
): InventoryAlert {
  const base: InventoryAlert = {
    id: overrides.id ?? 'alert-001',
    inventoryId: overrides.inventoryId ?? 'inventory-001',
    alert_type: overrides.alert_type ?? InventoryAlertType.REMINDER,
    title: overrides.title ?? 'Test Alert Title',
    message: overrides.message ?? 'Test alert message',
    company_code: overrides.company_code ?? 'XPC',
    equipmentId: overrides.equipmentId ?? 'equipment-001',
    category: overrides.category ?? 'forklift',
    status: overrides.status ?? INVENTORY_STATUS.CHECKING_REQUIRED,
    reminder_time: overrides.reminder_time ?? 7,
    reminder_type: overrides.reminder_type ?? 'DAY',
    cert_from: overrides.cert_from ?? new Date('2025-01-01T00:00:00Z'),
    cert_to: overrides.cert_to ?? new Date('2025-12-31T23:59:59Z'),
    created_at: overrides.created_at ?? new Date('2025-01-15T10:30:00Z'),
    updated_at: overrides.updated_at ?? new Date('2025-01-15T10:30:00Z'),
  };

  // Handle explicit null/undefined cases
  const record = base as unknown as Record<string, unknown>;
  if ('reminder_time' in overrides && overrides.reminder_time === null)
    record.reminder_time = null;
  if ('reminder_time' in overrides && overrides.reminder_time === undefined)
    delete record.reminder_time;
  if ('reminder_type' in overrides && overrides.reminder_type === null)
    record.reminder_type = null;
  if ('reminder_type' in overrides && overrides.reminder_type === undefined)
    delete record.reminder_type;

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
 * Assert category4S is digitalised-tracking-system
 */
export function assertDigitalisedTrackingCategory(category4S: string): void {
  expect(category4S).toBe('digitalised-tracking-system');
}

/**
 * Assert CIC software payload structure (Appendix C digitalised-tracking-system)
 */
export function assertSoftwarePayloadStructure(
  software: Record<string, unknown>,
): void {
  // Required fields
  expect(software).toHaveProperty('category4S');
  assertDigitalisedTrackingCategory(software.category4S as string);
  expect(software).toHaveProperty('siteId');
  expect(typeof software.siteId).toBe('string');
  expect(software).toHaveProperty('plantToolProperties');
  expect(typeof software.plantToolProperties).toBe('object');

  const ptp = software.plantToolProperties as Record<string, unknown>;
  expect(ptp).toHaveProperty('deviceSn');
  expect(typeof ptp.deviceSn).toBe('string');
  expect(ptp).toHaveProperty('machineId');
  expect(typeof ptp.machineId).toBe('string');
  expect(ptp).toHaveProperty('deviceStatus');
  expect(typeof ptp.deviceStatus).toBe('number');
  expect(ptp).toHaveProperty('machineType');
  expect(typeof ptp.machineType).toBe('number');
  expect(ptp).toHaveProperty('type');
  expect(typeof ptp.type).toBe('number');
  expect(ptp).toHaveProperty('checkStatus');
  expect(typeof ptp.checkStatus).toBe('number');
  expect(ptp).toHaveProperty('createTime');
  assertIso8601(ptp.createTime, 'createTime');
}

/**
 * Assert CIC alert payload structure (Appendix E digitalised-tracking-system)
 */
export function assertAlertPayloadStructure(
  alert: Record<string, unknown>,
): void {
  // Required fields
  expect(alert).toHaveProperty('category4S');
  assertDigitalisedTrackingCategory(alert.category4S as string);
  expect(alert).toHaveProperty('siteId');
  expect(typeof alert.siteId).toBe('string');
  expect(alert).toHaveProperty('deviceSn');
  expect(typeof alert.deviceSn).toBe('string');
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
 * Assert alertType is valid for digitalised-tracking-system
 * According to CIC docs Appendix E:
 * - failure-inspect-on-time
 * - check-reminders
 * - certificate-expiration
 * - others
 */
export function assertValidAlertType(alertType: string): void {
  const validTypes = [
    'failure-inspect-on-time',
    'check-reminders',
    'certificate-expiration',
    'others',
  ];
  expect(validTypes).toContain(alertType);
}

/**
 * Assert deviceStatus is within valid range (0-1)
 * According to CIC docs: 0 - Inactive, 1 - Active
 */
export function assertValidDeviceStatus(deviceStatus: number): void {
  expect(deviceStatus).toBeGreaterThanOrEqual(0);
  expect(deviceStatus).toBeLessThanOrEqual(1);
}

/**
 * Assert checkStatus is within valid range (0-2)
 * According to CIC docs: 0 - Pending inspection, 1 - Inspection Passed, 2 - Inspection failed
 */
export function assertValidCheckStatus(checkStatus: number): void {
  expect(checkStatus).toBeGreaterThanOrEqual(0);
  expect(checkStatus).toBeLessThanOrEqual(2);
}

/**
 * Assert voltage is within valid range (1-4)
 * According to CIC docs Appendix C: 1, 2, 3, 4
 */
export function assertValidVoltage(voltage: number): void {
  expect(voltage).toBeGreaterThanOrEqual(1);
  expect(voltage).toBeLessThanOrEqual(4);
}

/**
 * Assert certificateStatus is within valid range (0-5)
 * According to CIC docs:
 * 0 - normal
 * 1 - Expired
 * 2 - Expires in 7 days
 * 3 - Expires in 30 days
 * 4 - Expires in half a year
 * 5 - Expires in 1 year
 */
export function assertValidCertificateStatus(certificateStatus: number): void {
  expect(certificateStatus).toBeGreaterThanOrEqual(0);
  expect(certificateStatus).toBeLessThanOrEqual(5);
}

// =============================================================================
// Alert Type Test Cases (CIC Appendix E digitalised-tracking-system)
// =============================================================================

export const ALERT_TYPE_CASES = [
  {
    alert_type: InventoryAlertType.REMINDER,
    cert_to: new Date('2025-12-31T23:59:59Z'),
    status: INVENTORY_STATUS.CHECKING_REQUIRED,
    expected: 'check-reminders',
    description: 'Reminder (before deadline)',
  },
  {
    alert_type: InventoryAlertType.REMINDER,
    cert_to: new Date('2024-01-01T00:00:00Z'), // Expired
    status: INVENTORY_STATUS.EXPIRED,
    expected: 'failure-inspect-on-time',
    description: 'Reminder (deadline passed) → failure-inspect-on-time',
  },
  {
    alert_type: InventoryAlertType.EXPIRED,
    cert_to: new Date('2024-01-01T00:00:00Z'),
    status: INVENTORY_STATUS.EXPIRED,
    expected: 'certificate-expiration',
    description: 'Expired certificate',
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
