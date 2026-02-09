import { ISmartGateDevice } from '../../../src/modules/smart-gate/entities/smart-gate-device.entity';
import {
  ISmartGateEventLog,
  SmartGateEventLog,
} from '../../../src/modules/smart-gate/entities/smart-gate-event-log.entity';
import {
  ObjectMapping,
  ObjectType,
} from '../../../src/database/models/object-mapping.model';
import { InOutType } from '../../../src/modules/smart-gate/enums/InOutType';
import moment from 'moment-timezone';

export interface SmartGateDeviceOverrides {
  id?: string;
  company_code?: string | null;
  imei?: string;
  name?: string;
  description?: string;
  created_at?: Date;
  updated_at?: Date;
  object_mapping?: ObjectMapping;
}

export function createSmartGateDevice(
  overrides: SmartGateDeviceOverrides = {},
): ISmartGateDevice {
  const random = Math.random().toString(36).substring(2, 15);
  const uniqueId = `device-e2e-${moment().unix() + random}`;

  const base: ISmartGateDevice = {
    id: overrides.id ?? uniqueId,
    company_code: overrides.company_code ?? 'XPC',
    imei: overrides.imei ?? uniqueId,
    name: overrides.name ?? 'Smart Gate 001',
    description: overrides.description ?? 'Test smart gate device',
    created_at: overrides.created_at ?? new Date('2025-01-01T00:00:00.000Z'),
    updated_at: overrides.updated_at ?? new Date('2025-01-15T10:30:00.000Z'),
    object_mapping:
      overrides.object_mapping ??
      ({
        longitude: 114.1694,
        latitude: 22.3193,
        object_type: ObjectType.SMART_GATE,
        company_code: overrides.company_code ?? 'XPC',
        id: overrides.id ?? uniqueId,
      } as ObjectMapping),
  };

  return {
    ...base,
    ...overrides,
  };
}

export interface SmartGateAlertOverrides {
  id?: string;
  company_code?: string;
  imei?: string;
  device_id?: string;
  card_no?: string;
  employee_id?: string;
  inout_type?: InOutType;
  department?: string;
  event_time?: Date;
  worker_name?: string;
  deviceName?: string;
}

export function createSmartGateAlertEvent(
  overrides: SmartGateAlertOverrides = {},
): ISmartGateEventLog {
  const deviceId = overrides.device_id ?? 'smart-gate-device-001';
  const alertId = overrides.id ?? `alert-${moment().unix()}`;
  const base: ISmartGateEventLog = {
    id: alertId,
    company_code: overrides.company_code ?? 'XPC',
    imei: overrides.imei ?? 'smart-gate-imei-001',
    device_id: deviceId,
    device: {
      id: deviceId,
      name: overrides.deviceName ?? 'Smart Gate 001',
    } as SmartGateEventLog['device'],
    card_no: overrides.card_no ?? 'CARD-001',
    employee_id: overrides.employee_id ?? 'EMP-001',
    inout_type: overrides.inout_type ?? InOutType.IN,
    department: overrides.department ?? 'Dept A',
    event_time: overrides.event_time ?? new Date('2025-01-15T10:00:00.000Z'),
    worker_name: overrides.worker_name ?? 'John Doe',
    raw_payload: {},
    created_at: new Date('2025-01-15T10:00:00.000Z'),
    updated_at: new Date('2025-01-15T10:05:00.000Z'),
  };

  return {
    ...base,
    ...overrides,
  };
}

export function createPushMessage<T>(content: T): {
  content: Buffer;
  fields: Record<string, unknown>;
  properties: Record<string, unknown>;
} {
  return {
    content: Buffer.from(JSON.stringify(content)),
    fields: {},
    properties: {},
  };
}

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

export interface SiteMapping {
  siteId: string;
  cicSiteId?: number;
}

export const DEFAULT_SITE_MAPPING: Record<string, SiteMapping> = {
  XPC: { siteId: 'XPC', cicSiteId: 1001 },
};

export const EMPTY_SITE_MAPPING: Record<string, SiteMapping> = {};
