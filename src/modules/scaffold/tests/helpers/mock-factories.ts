import ScaffoldDevice from '../../entities/scaffold-device.entity';
import ScaffoldAlert from '../../entities/scaffold-alert.entity';
import { ScaffoldDeviceStatus } from '../../enums/ScaffoldDeviceStatus';

/**
 * Factory to create mock ScaffoldDevice entities
 */
export function createMockScaffoldDevice(
  overrides?: Partial<ScaffoldDevice>,
): ScaffoldDevice {
  return {
    id: 'scaffold-device-123',
    company_code: 'XPC',
    device_id: '34cdb08fab3a',
    status: ScaffoldDeviceStatus.NORMAL,
    name: 'Scaffold Device 1',
    location: '1號連牆器',
    sensor_number: 1,
    battery_percentage: 95,
    temperature: 34,
    humidity: 85,
    air_pressure: 1002,
    latest_inclination: 6,
    normal_inclination: 0,
    deviation: 5,
    last_data_timestamp: new Date('2025-10-01T10:25:30.000Z'),
    created_at: new Date('2025-07-02T05:35:04.000Z'),
    updated_at: new Date('2026-01-23T06:32:27.000Z'),
    ...overrides,
  } as ScaffoldDevice;
}

/**
 * Factory to create mock ScaffoldAlert entities (used for measurements)
 */
export function createMockScaffoldAlert(
  overrides?: Partial<ScaffoldAlert>,
): ScaffoldAlert {
  return {
    id: 'scaffold-alert-123',
    company_code: 'XPC',
    device_id: '34cdb08fab3a',
    scaffold_device_id: 'scaffold-device-123',
    status: ScaffoldDeviceStatus.NORMAL,
    angle_deviation: 5,
    normal_angle: 0,
    angle: 6,
    battery_percentage: 95,
    pressure: 1002,
    humidity: 85,
    temperature: 34,
    timestamp: new Date('2025-10-01T10:25:30.000Z'),
    created_at: new Date('2026-01-23T06:32:27.000Z'),
    updated_at: new Date('2026-01-23T06:32:27.000Z'),
    ...overrides,
  } as ScaffoldAlert;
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
