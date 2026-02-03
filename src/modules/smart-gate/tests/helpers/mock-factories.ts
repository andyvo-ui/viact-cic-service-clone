import {
  ISmartGateDevice,
  SmartGateDevice,
} from '../../entities/smart-gate-device.entity';
import { ISmartGateEventLog } from '../../entities/smart-gate-event-log.entity';
import { DeviceStatus } from '../../enums/DeviceStatus';
import { InOutType } from '../../enums/InOutType';
import { ObjectMapping } from '../../../objects-mapping/models/object_mapping.model';

/**
 * Factory to create mock SmartGateDevice entities
 */
export function createMockSmartGateDevice(
  overrides?: Partial<ISmartGateDevice>,
): ISmartGateDevice {
  return {
    id: 'smart-gate-device-123',
    company_code: 'XPC',
    imei: '123456789012345',
    name: 'Smart Gate Device 1',
    status: DeviceStatus.CONNECTED,
    description: 'Test smart gate device',
    created_at: new Date('2025-01-01T00:00:00.000Z'),
    updated_at: new Date('2026-01-23T06:32:27.000Z'),
    object_mapping: {
      longitude: 114.1694,
      latitude: 22.3193,
    } as ObjectMapping,
    ...overrides,
  } as ISmartGateDevice;
}

/**
 * Factory to create mock SmartGateEventLog entities
 */
export function createMockSmartGateEventLog(
  overrides?: Partial<ISmartGateEventLog>,
): ISmartGateEventLog {
  return {
    id: 'smart-gate-event-123',
    company_code: 'XPC',
    imei: '123456789012345',
    device_id: 'smart-gate-device-123',
    card_no: 'CARD-001',
    employee_id: 'EMP-001',
    inout_type: InOutType.IN,
    department: 'Engineering',
    event_time: new Date('2025-10-01T10:25:30.000Z'),
    worker_name: 'John Doe',
    created_at: new Date('2026-01-23T06:32:27.000Z'),
    updated_at: new Date('2026-01-23T06:32:27.000Z'),
    device: {
      id: 'smart-gate-device-123',
      name: 'Smart Gate Device 1',
    } as SmartGateDevice,
    ...overrides,
  } as ISmartGateEventLog;
}

/**
 * Helper to create a future date
 */
export function createFutureDate(days = 30): Date {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}

/**
 * Helper to create a past date
 */
export function createPastDate(days = 30): Date {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
}
