import { SmartLockDeviceInfo } from '../../entities/smart_lock_device_info.entity';
import { SmartLockEventLogs } from '../../entities/smart_lock_event_logs.entity';
import { SmartLockAlarmEvent } from '../../entities/smart_lock_alarm_event.entity';
import { SmartLockEvent } from '../../entities/smart-lock-event.interface';
import { SmartLockAlertEvent } from '../../entities/smart-lock-alert-event.interface';

/**
 * Factory to create mock SmartLockDeviceInfo entities
 */
export function createMockSmartLockDeviceInfo(
  overrides?: Partial<SmartLockDeviceInfo>,
): SmartLockDeviceInfo {
  const mockDevice = {
    id: 'test-device-id-123',
    name: 'Test Smart Lock',
    description: 'Test Description',
    company_code: 'test-site-id',
    asset_guid: 'test-asset-guid',
    version: 'v1.0',
    gateway_id: null,
    battery: 71,
    voltage: 0,
    longitude: 116.033196,
    latitude: 23.418995,
    speed: 9,
    direction: 2,
    mileage: 0,
    cell_signal: 0,
    gnss_signal: 0,
    loc_type: 0,
    cells: '0,0,0,0',
    lock_rope: 'none',
    lock_status: 0,
    created_at: new Date('2024-01-01T00:00:00Z'),
    updated_at: new Date('2025-11-24T08:30:02Z'),
    type: null,
    lock_location_status: 0,
    no_alarm_status: 0,
    unlock_for_too_long_status: 0,
    unlock_for_too_long_timeout: 120,
    last_unlock_time: new Date('2025-11-24T08:20:02Z'),
    location_id: null,
    data_source_type: null,
    ...overrides,
  } as SmartLockDeviceInfo;

  return mockDevice;
}

/**
 * Factory to create mock SmartLockEvent (from RabbitMQ)
 */
export function createMockSmartLockEvent(
  overrides?: Partial<SmartLockEvent>,
): SmartLockEvent {
  return {
    id: 'event-id-123',
    asset_id: '791410000240',
    company_code: 'ytph',
    event_type: 'unlock',
    unlock_type: 'card_unlock',
    datetime: '2025-11-29T08:25:36.000Z',
    longitude: 114.240268,
    latitude: 22.298384,
    speed: 1,
    mileage: 3,
    cells: '454,12,40301,25883474',
    card: null,
    password: null,
    ...overrides,
  };
}

/**
 * Factory to create mock SmartLockEventLogs entities
 */
export function createMockSmartLockEventLogs(
  overrides?: Partial<SmartLockEventLogs>,
): SmartLockEventLogs {
  const mockEvent = {
    id: 'event-id-123',
    asset_id: '791410000240',
    gateway_id: null,
    company_code: 'ytph',
    event_type: 'unlock',
    unlock_type: 'card_unlock',
    datetime: new Date('2025-11-29T08:25:36.000Z'),
    longitude: 114.240268,
    latitude: 22.298384,
    speed: 1,
    mileage: 3,
    cells: '454,12,40301,25883474',
    card: null,
    password: null,
    ...overrides,
  } as SmartLockEventLogs;

  return mockEvent;
}

/**
 * Factory to create mock SmartLockAlertEvent (from RabbitMQ)
 */
export function createMockSmartLockAlertEvent(
  overrides?: Partial<SmartLockAlertEvent>,
): SmartLockAlertEvent {
  return {
    id: 'alert-id-123',
    asset_id: '791410000240',
    company_code: 'ytph',
    gateway_id: null,
    alarm_type: 45, // LOW_BATTERY
    datetime: '2025-11-29T08:25:36.000Z',
    longitude: 114.240268,
    latitude: 22.298384,
    speed: 0,
    mileage: 0,
    cells: '454,12,40301,25883474',
    describe: null,
    file_index: null,
    ...overrides,
  };
}

/**
 * Factory to create mock SmartLockAlarmEvent entities
 */
export function createMockSmartLockAlarmEvent(
  overrides?: Partial<SmartLockAlarmEvent>,
): SmartLockAlarmEvent {
  const mockAlarm = {
    id: 'alarm-id-123',
    asset_id: '791410000240',
    gateway_id: null,
    company_code: 'ytph',
    alarm_type: 45, // LOW_BATTERY
    datetime: new Date('2025-11-29T08:25:36.000Z'),
    longitude: 114.240268,
    latitude: 22.298384,
    speed: 0,
    mileage: 0,
    cells: '454,12,40301,25883474',
    describe: null,
    file_index: null,
    ...overrides,
  } as SmartLockAlarmEvent;

  return mockAlarm;
}

/**
 * Factory to create array of mock SmartLockEvent
 */
export function createMockSmartLockEvents(
  count: number = 1,
  overrides?: Partial<SmartLockEvent>,
): SmartLockEvent[] {
  return Array.from({ length: count }, (_, index) =>
    createMockSmartLockEvent({
      id: `event-id-${index}`,
      ...overrides,
    }),
  );
}

/**
 * Factory to create array of mock SmartLockAlertEvent
 */
export function createMockSmartLockAlertEvents(
  count: number = 1,
  overrides?: Partial<SmartLockAlertEvent>,
): SmartLockAlertEvent[] {
  return Array.from({ length: count }, (_, index) =>
    createMockSmartLockAlertEvent({
      id: `alert-id-${index}`,
      ...overrides,
    }),
  );
}
