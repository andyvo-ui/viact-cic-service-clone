import MewpDevice from '../../entities/mewp-device.entity';
import MewpAlert from '../../entities/mewp-alert.entity';
import { MewpAlertType } from '../../enums/mewp-alert-type.enum';
import { MewpAlertLevel } from '../../enums/mewp-alert-level.enum';
import { MewpAlertStatus } from '../../enums/mewp-alert-status.enum';

/**
 * Factory to create mock MewpDevice entities
 */
export function createMockMewpDevice(
  overrides?: Partial<MewpDevice>,
): MewpDevice {
  return {
    id: 'mewp-device-123',
    company_code: 'XPC',
    device_id: 'MEWP-001',
    name: 'MEWP Monitor 1',
    remark: 'In use',
    created_at: new Date('2025-01-01T00:00:00.000Z'),
    updated_at: new Date('2026-01-23T06:32:27.000Z'),
    ...overrides,
  } as MewpDevice;
}

/**
 * Factory to create mock MewpAlert entities
 */
export function createMockMewpAlert(overrides?: Partial<MewpAlert>): MewpAlert {
  return {
    id: 'mewp-alert-123',
    company_code: 'XPC',
    device_id: 'MEWP-001',
    mewp_id: 'mewp-device-123',
    type: MewpAlertType.LOW_BATTERY,
    level: MewpAlertLevel.NOTIFICATION,
    status: MewpAlertStatus.UNPROCESSED,
    message: 'Low battery',
    timestamp: new Date('2025-10-01T10:25:30.000Z'),
    notify_recipient_name: 'Mike',
    notify_recipient_phone: '65460369',
    created_at: new Date('2026-01-23T06:32:27.000Z'),
    updated_at: new Date('2026-01-23T06:32:27.000Z'),
    ...overrides,
  } as MewpAlert;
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
