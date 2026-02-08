/**
 * AI Camera (ai-monitoring) Push E2E Test Fixtures
 * CIC SSSS API Framework Baseline v0.12 - ai-monitoring, tower-crane, mobile-plant-operation
 *
 * Provides:
 * - Input data factories (Monitor, Detection)
 * - CIC payload assertion helpers for ai-monitoring
 * - ensureDevicesOnCmp for beforeAll in alerts spec
 */
import { CicDeviceCategory } from '../../../src/modules/mcp/enums/device-category.enum';
import { CATEGORY_SHORT_CODE_MAP } from '../../../src/modules/mcp/enums/device-category-short.enum';
import moment from 'moment-timezone';

/** Monitor-like plain object for JSON message (device create/update/delete) */
export interface MonitorInput {
  id: string;
  company_code: string;
  name: string;
  sn: string;
  connection_uri: string;
  location: string;
  engines: string[];
  description: string;
  created_at: Date | string;
  updated_at: Date | string;
}

/** Detection-like plain object for JSON message (alert create/update); monitor required for company_code */
export interface DetectionInput {
  id: string;
  timestamp: Date | string;
  approved?: string;
  monitor_id: string;
  engine: string;
  image_url: string;
  video_url?: string;
  license_plate?: string;
  created_at: Date | string;
  updated_at: Date | string;
  monitor?: { company_code: string };
}

const AI_MONITORING_SHORT =
  CATEGORY_SHORT_CODE_MAP[CicDeviceCategory.AI_MONITORING];
const TOWER_CRANE_SHORT =
  CATEGORY_SHORT_CODE_MAP[CicDeviceCategory.TOWER_CRANE];
const MOBILE_PLANT_SHORT =
  CATEGORY_SHORT_CODE_MAP[CicDeviceCategory.MOBILE_PLANT_OPERATION];

// =============================================================================
// Monitor Input Factory
// =============================================================================

export interface MonitorInputOverrides {
  id?: string;
  company_code?: string | null;
  name?: string;
  sn?: string;
  connection_uri?: string;
  location?: string;
  engines?: string[];
  description?: string;
  created_at?: Date | string;
  updated_at?: Date | string;
}

/**
 * Create a valid Monitor-like input for device create/update/delete testing.
 * engines drives category4S: [] or other → ai-monitoring; 'danger-zone-tower-crane' → tower-crane; 'mobile-plant-intrusion' → mobile-plant-operation.
 */
export function createMonitorInput(
  overrides: MonitorInputOverrides = {},
): MonitorInput {
  const base: MonitorInput = {
    id: overrides.id ?? 'monitor-uuid-001',
    company_code: overrides.company_code ?? 'XPC',
    name: overrides.name ?? 'AI Camera 001',
    sn: overrides.sn ?? 'sn-ai-001',
    connection_uri: overrides.connection_uri ?? 'rtsp://example.com/stream',
    location: overrides.location ?? 'Gate A',
    engines: overrides.engines ?? [],
    description: overrides.description ?? 'Test camera',
    created_at: overrides.created_at ?? new Date('2025-01-01T00:00:00Z'),
    updated_at: overrides.updated_at ?? new Date('2025-01-15T10:30:00Z'),
  };
  return { ...base, ...overrides } as MonitorInput;
}

// =============================================================================
// Detection Input Factory
// =============================================================================

export interface DetectionInputOverrides {
  id?: string;
  timestamp?: Date | string;
  approved?: string;
  monitor_id?: string;
  engine?: string;
  image_url?: string;
  video_url?: string;
  license_plate?: string;
  created_at?: Date | string;
  updated_at?: Date | string;
  monitor?: { company_code: string };
}

/**
 * Create a valid Detection-like input for alert create/update testing.
 * Must include monitor: { company_code } for mapper to resolve siteId.
 */
export function createDetectionInput(
  overrides: DetectionInputOverrides = {},
): DetectionInput {
  const companyCode = overrides.monitor?.company_code ?? 'XPC';
  const monitorId = overrides.monitor_id ?? moment().format('YYYYMMDDHHmmss');
  const base: DetectionInput = {
    id: overrides.id ?? 'detection-001',
    timestamp: overrides.timestamp ?? new Date('2025-01-15T10:00:00Z'),
    approved: overrides.approved ?? 'pending',
    monitor_id: monitorId,
    engine: overrides.engine ?? 'restricted-area',
    image_url: overrides.image_url ?? 'https://example.com/img.jpg',
    video_url: overrides.video_url,
    license_plate: overrides.license_plate ?? '',
    created_at: overrides.created_at ?? new Date('2025-01-15T10:00:00Z'),
    updated_at: overrides.updated_at ?? new Date('2025-01-15T10:30:00Z'),
    monitor: { company_code: companyCode },
  };
  return { ...base, ...overrides } as DetectionInput;
}

// =============================================================================
// Message Buffer Utilities
// =============================================================================

export function createMessage<T>(content: T): { content: Buffer } {
  return {
    content: Buffer.from(JSON.stringify(content)),
  };
}

/** Full message shape required by AiMonitoringPushService handlers (content + fields + properties). */
export function createPushMessage<T>(content: T): {
  content: Buffer;
  fields: Record<string, unknown>;
  properties: Record<string, unknown>;
} {
  return {
    ...createMessage(content),
    fields: {},
    properties: {},
  };
}

export function createInvalidJsonMessage(): { content: Buffer } {
  return {
    content: Buffer.from('{ invalid json }'),
  };
}

/** Invalid JSON message with full shape for push handlers. */
export function createInvalidJsonPushMessage(): {
  content: Buffer;
  fields: Record<string, unknown>;
  properties: Record<string, unknown>;
} {
  return {
    content: Buffer.from('{ invalid json }'),
    fields: {},
    properties: {},
  };
}

// =============================================================================
// Site Mapping and ensureDevicesOnCmp (beforeAll for alerts spec)
// =============================================================================

export interface SiteMapping {
  siteId: string;
  cicSiteId?: number;
}

export const DEFAULT_SITE_MAPPING: Record<string, SiteMapping> = {
  XPC: { siteId: 'XPC', cicSiteId: 1001 },
};

export const EMPTY_SITE_MAPPING: Record<string, SiteMapping> = {};

export type Category4SAiMonitoring =
  | typeof CicDeviceCategory.AI_MONITORING
  | typeof CicDeviceCategory.TOWER_CRANE
  | typeof CicDeviceCategory.MOBILE_PLANT_OPERATION;

function shortCodeForCategory(category4S: Category4SAiMonitoring): string {
  switch (category4S) {
    case CicDeviceCategory.AI_MONITORING:
      return AI_MONITORING_SHORT;
    case CicDeviceCategory.TOWER_CRANE:
      return TOWER_CRANE_SHORT;
    case CicDeviceCategory.MOBILE_PLANT_OPERATION:
      return MOBILE_PLANT_SHORT;
    default:
      return AI_MONITORING_SHORT;
  }
}

/**
 * Build minimal CIC ai-monitoring device payload for POST to CMP.
 * Use in beforeAll of alerts spec so deviceSn exists when pushing alerts.
 */
export function buildCicDevicePayloadForCmp(
  monitorId: string,
  companyCode: string,
  category4S: Category4SAiMonitoring = CicDeviceCategory.AI_MONITORING,
  siteMapping?: SiteMapping | null,
): Record<string, unknown> {
  const shortCode = shortCodeForCategory(category4S);
  const deviceSn = `${shortCode}.${monitorId}`;
  const siteId = siteMapping?.siteId ?? companyCode;
  const pushAt = new Date().toISOString();
  return {
    category4S,
    siteId,
    cicSiteId: siteMapping?.cicSiteId,
    pushAt,
    deviceProperties: {
      deviceSn,
      deviceName: monitorId,
    },
    machineProperties: {
      machineId: 'N/A',
      machineType: 'unknown',
    },
    additionalProperties: {
      remark: 'Test camera',
      streamUrl: 'rtsp://example.com/stream',
      locationDesc: 'Gate A',
    },
  };
}

/**
 * Create device(s) on CMP in beforeAll by POSTing to /api/v1/devices.
 * Call from alerts spec with the same monitor_id(s) that Detections will use.
 */
export async function ensureDevicesOnCmp(
  callCmpApi: (
    endpoint: string,
    method: string,
    data?: unknown,
  ) => Promise<{ status: number; data: unknown }>,
  devices: Array<{
    monitorId: string;
    companyCode: string;
    category4S?: Category4SAiMonitoring;
  }>,
  siteMapping: Record<string, SiteMapping> = DEFAULT_SITE_MAPPING,
): Promise<void> {
  if (devices.length === 0) return;
  const payload = devices.map((d) =>
    buildCicDevicePayloadForCmp(
      d.monitorId,
      d.companyCode,
      d.category4S ?? CicDeviceCategory.AI_MONITORING,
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
// CIC Payload Assertion Helpers (ai-monitoring)
// =============================================================================

export const ISO_8601_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?(Z|[+-]\d{2}:\d{2})$/;

export function assertIso8601(value: unknown, _fieldName: string): void {
  expect(typeof value).toBe('string');
  expect(value).toMatch(ISO_8601_REGEX);
}

const VALID_CATEGORY_4S: string[] = [
  CicDeviceCategory.AI_MONITORING,
  CicDeviceCategory.TOWER_CRANE,
  CicDeviceCategory.MOBILE_PLANT_OPERATION,
];

export function assertAiMonitoringCategory4S(category4S: string): void {
  expect(VALID_CATEGORY_4S).toContain(category4S);
}

export function assertAmDeviceSn(
  deviceSn: string,
  expectedRawId: string,
  shortCode: 'AM' | 'TC' | 'MP' = 'AM',
): void {
  expect(deviceSn).toBe(`${shortCode}.${expectedRawId}`);
}

export function assertAiMonitoringDevicePayload(
  device: Record<string, unknown>,
): void {
  expect(device).toHaveProperty('category4S');
  assertAiMonitoringCategory4S(device.category4S as string);
  expect(device).toHaveProperty('siteId');
  expect(typeof device.siteId).toBe('string');
  expect(device).toHaveProperty('pushAt');
  assertIso8601(device.pushAt, 'pushAt');
  expect(device).toHaveProperty('deviceProperties');
  const dp = device.deviceProperties as Record<string, unknown>;
  const ap = device.additionalProperties as Record<string, unknown>;

  expect(dp).toHaveProperty('deviceSn');
  expect(typeof dp.deviceSn).toBe('string');
  const sn = dp.deviceSn as string;
  expect([
    AI_MONITORING_SHORT,
    TOWER_CRANE_SHORT,
    MOBILE_PLANT_SHORT,
  ]).toContain(sn.split('.')[0]);
  expect(dp).toHaveProperty('deviceName');
  expect(ap).toHaveProperty('streamUrl');
  expect(ap).toHaveProperty('locationDesc');
}

export function assertAiMonitoringAlertPayload(
  alert: Record<string, unknown>,
): void {
  expect(alert).toHaveProperty('category4S');
  assertAiMonitoringCategory4S(alert.category4S as string);
  expect(alert).toHaveProperty('siteId');
  expect(alert).toHaveProperty('deviceSn');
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
  const msg = ap.alertMessage as Record<string, string>;
  expect(msg).toHaveProperty('en-HK');
  expect(msg).toHaveProperty('zh-HK');
  expect(msg).toHaveProperty('zh-CN');
  expect(alert).toHaveProperty('additionalProperties');
  const add = alert.additionalProperties as Record<string, unknown>;
  expect(add).toHaveProperty('imageUrl');
  expect(add).toHaveProperty('licensePlate');
}

export function assertAlert003MediaPayload(
  media: Record<string, unknown>,
): void {
  expect(media).toHaveProperty('alertId');
  expect(media).toHaveProperty('pushAt');
  assertIso8601(media.pushAt, 'pushAt');
  expect(media).toHaveProperty('videoUrl');
  expect(typeof media.videoUrl).toBe('string');
}

export function assertValidAlertLevel(alertLevel: number): void {
  expect(alertLevel).toBeGreaterThanOrEqual(0);
  expect(alertLevel).toBeLessThanOrEqual(2);
}

export function assertValidAlertStatus(alertStatus: number): void {
  expect(alertStatus).toBeGreaterThanOrEqual(0);
  expect(alertStatus).toBeLessThanOrEqual(2);
}

// =============================================================================
// Engine → alertType (Appendix H ai-monitoring) – for parameterized tests
// =============================================================================

export const ENGINE_TO_ALERT_TYPE_CASES: Array<{
  engine: string;
  expectedAlertType: string;
}> = [
  { engine: 'driver-fatigue', expectedAlertType: 'fatigued-driving' },
  { engine: 'drowsiness', expectedAlertType: 'fatigued-driving' },
  { engine: 'no-driver', expectedAlertType: 'no-driver' },
  {
    engine: 'making-or-receiving-phone-calls',
    expectedAlertType: 'receiving-phone-calls',
  },
  { engine: 'smoking', expectedAlertType: 'smoking-behaviour' },
  { engine: 'driver-distraction', expectedAlertType: 'distracted-driving' },
  {
    engine: 'no-safety-helmet',
    expectedAlertType: 'not-wearing-safety-helmet',
  },
  {
    engine: 'no-reflective-vest',
    expectedAlertType: 'not-wearing-reflective-vest',
  },
  { engine: 'open-flame', expectedAlertType: 'open-flame' },
  { engine: 'open-smoke', expectedAlertType: 'open-smoke' },
  {
    engine: 'danger-zone-tower-crane',
    expectedAlertType: 'people-in-lifting-range',
  },
  { engine: 'restricted-area', expectedAlertType: 'restricted-area' },
  { engine: 'danger-zone', expectedAlertType: 'restricted-area' },
  { engine: 'mechanical-approach', expectedAlertType: 'mechanical-approach' },
  { engine: 'edge-dangerous-area', expectedAlertType: 'edge-dangerous-area' },
  { engine: 'lifting-area', expectedAlertType: 'lifting-area' },
  { engine: 'machinery-speeding', expectedAlertType: 'machinery-speeding' },
  { engine: 'no-safety-belt', expectedAlertType: 'not-wearing-safety-belt' },
  { engine: 'mobile-plant-intrusion', expectedAlertType: 'too-close-distance' },
  { engine: 'others', expectedAlertType: 'others' },
  { engine: 'unknown-engine-xyz', expectedAlertType: 'others' },
];
