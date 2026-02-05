/**
 * Permit Push E2E Test Fixtures
 * CIC SSSS API Framework Baseline v0.12 - e-permit category
 *
 * Provides:
 * - Mock input data factories (software/permit, alerts/permitLog)
 * - CMP mock setup utilities
 * - CIC payload assertion helpers
 */
import { Permit } from '../../../src/modules/permit/entities/permit.entity';
import { PermitLog } from '../../../src/modules/permit/entities/permit_log.entity';
import { PermitStatus } from '../../../src/modules/permit/entities/permit.entity';
import { PermitLogTypes } from '../../../src/modules/permit/interface';
import { PermitAlertType } from '../../../src/modules/permit/constants/alert-type.constant';

// =============================================================================
// Software Input Factories (Permit)
// =============================================================================

export interface SoftwareInputOverrides {
  id?: number;
  pId?: string;
  name?: string;
  desc?: string;
  company_code?: string | null;
  status?: PermitStatus;
  valid_start_time?: Date;
  valid_end_time?: Date;
  file_url?: string | null;
  is_draft?: boolean;
  created_at?: Date;
  updated_at?: Date;
}

/**
 * Create a valid Permit input for testing
 */
export function createSoftwareInput(
  overrides: SoftwareInputOverrides = {},
): Permit {
  const base = {
    id: overrides.id ?? 1,
    pId: overrides.pId ?? 'permit-001',
    name: overrides.name ?? 'Test Permit',
    desc: overrides.desc ?? 'Test permit description',
    company_code: overrides.company_code ?? 'XPC',
    status: overrides.status ?? PermitStatus.OPEN,
    valid_start_time:
      overrides.valid_start_time ?? new Date('2025-01-01T00:00:00Z'),
    valid_end_time:
      overrides.valid_end_time ?? new Date('2025-12-31T23:59:59Z'),
    file_url: overrides.file_url ?? 'https://example.com/permit.pdf',
    is_draft: overrides.is_draft ?? false,
    created_at: overrides.created_at ?? new Date('2025-01-01T00:00:00Z'),
    updated_at: overrides.updated_at ?? new Date('2025-01-15T10:30:00Z'),
  };
  return { ...base, ...overrides } as Permit;
}

// =============================================================================
// Alert Input Factories (PermitLog)
// =============================================================================

export interface AlertInputOverrides {
  id?: string;
  permit_id?: number;
  type?: PermitLogTypes;
  log?: unknown;
  timestamps?: number;
  permit?: Permit | null;
}

/**
 * Create a valid PermitLog input for testing
 */
export function createAlertInput(
  overrides: AlertInputOverrides = {},
): PermitLog {
  const permit = overrides.permit ?? createSoftwareInput();
  const base: PermitLog = {
    id: overrides.id ?? 'log-001',
    permit_id: overrides.permit_id ?? permit.id,
    type: overrides.type ?? PermitLogTypes.STATUS_CHANGED,
    log: overrides.log ?? {
      from_status: PermitStatus.OPEN,
      to_status: PermitStatus.WORK_STARTED,
    },
    timestamps:
      overrides.timestamps ??
      Math.floor(new Date('2025-01-15T10:30:00Z').getTime() / 1000),
    permit: permit,
    created_by_id: 'user-001',
    created_by_email: 'user@example.com',
    created_by_name: 'Test User',
  };

  return { ...base, ...overrides } as PermitLog;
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
 * Assert category4S is e-permit
 */
export function assertEPermitCategory(category4S: string): void {
  expect(category4S).toBe('e-permit');
}

/**
 * Assert CIC software payload structure (Appendix C e-permit)
 */
export function assertSoftwarePayloadStructure(
  software: Record<string, unknown>,
): void {
  // Required fields
  expect(software).toHaveProperty('category4S');
  assertEPermitCategory(software.category4S as string);
  expect(software).toHaveProperty('siteId');
  expect(typeof software.siteId).toBe('string');
  expect(software).toHaveProperty('epermitProperties');
  expect(typeof software.epermitProperties).toBe('object');

  const epp = software.epermitProperties as Record<string, unknown>;
  expect(epp).toHaveProperty('epermitId');
  expect(typeof epp.epermitId).toBe('string');
  expect(epp).toHaveProperty('epermitName');
  expect(typeof epp.epermitName).toBe('string');
  expect(epp).toHaveProperty('epermitUrl');
  expect(typeof epp.epermitUrl).toBe('string');
  expect(epp).toHaveProperty('epermitStatus');
  expect(typeof epp.epermitStatus).toBe('number');
  expect(epp).toHaveProperty('expirationTime');
  expect(typeof epp.expirationTime).toBe('string');
  if (epp.expirationTime) {
    assertIso8601(epp.expirationTime, 'expirationTime');
  }
  expect(epp).toHaveProperty('createTime');
  expect(typeof epp.createTime).toBe('string');
  if (epp.createTime) {
    assertIso8601(epp.createTime, 'createTime');
  }
}

/**
 * Assert CIC alert payload structure (Appendix E e-permit)
 */
export function assertAlertPayloadStructure(
  alert: Record<string, unknown>,
): void {
  // Required fields
  expect(alert).toHaveProperty('category4S');
  assertEPermitCategory(alert.category4S as string);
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
 * Assert alertType is valid for e-permit
 * According to CIC docs Appendix E:
 * - expiration
 * - status_change
 * - others
 */
export function assertValidAlertType(alertType: string): void {
  const validTypes = [
    PermitAlertType.EXPIRATION,
    PermitAlertType.STATUS_CHANGE,
    PermitAlertType.OTHERS,
  ];
  expect(validTypes).toContain(alertType);
}

/**
 * Assert epermitStatus is within valid range (1-13)
 * According to CIC docs Appendix C:
 * 1 - Applied for
 * 2 - Under Approval
 * 3 - Effective
 * 4 - Cancelled
 * 5 - Expired but Not Cancelled
 * 6 - Draft
 * 7 - Pending
 * 8 - Approved
 * 9 - Rejected
 * 10 - In Revision
 * 11 - On Hold
 * 12 - Completed
 * 13 - Archived
 */
export function assertValidEPermitStatus(epermitStatus: number): void {
  expect(epermitStatus).toBeGreaterThanOrEqual(1);
  expect(epermitStatus).toBeLessThanOrEqual(13);
}

// =============================================================================
// Alert Type Test Cases (CIC Appendix E e-permit)
// =============================================================================

export const ALERT_TYPE_CASES = [
  {
    type: PermitLogTypes.EXPIRED,
    expected: PermitAlertType.EXPIRATION,
    expectedLevel: 2, // CRITICAL
    description: 'Expired permit → expiration alert',
  },
  {
    type: PermitLogTypes.STATUS_CHANGED,
    expected: PermitAlertType.STATUS_CHANGE,
    expectedLevel: 1, // MAJOR
    description: 'Status changed → status_change alert',
  },
  {
    type: PermitLogTypes.CREATE_PERMIT,
    expected: PermitAlertType.OTHERS,
    expectedLevel: 0, // NOTIFICATION
    description: 'Other log types → others alert',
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
