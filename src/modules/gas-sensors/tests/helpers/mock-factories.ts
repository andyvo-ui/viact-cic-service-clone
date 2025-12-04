import { GasSensor } from '../../entities/gas-sensor.entity';
import { GasMeterEvent } from '../../entities/gas-meter-event.interface';
import {
  GasMeterAlertEvent,
  GasMeterAlertEventWithDevice,
} from '../../entities/gas-meter-alert-event.interface';
import { GasDeviceWithMapping } from '../../entities/gas-device.interface';

/**
 * Factory to create mock GasSensor entities
 */
export function createMockGasSensor(overrides?: Partial<GasSensor>): GasSensor {
  const mockDevice = {
    device_id: '0813163497',
    company_code: 'demo_demo_3eb55b6e-01af-4b73-8c9c-70dc9b854a2a',
    alias: 'Test Gas Sensor Space',
    name: 'Test Gas Sensor',
    created_at: new Date('2024-04-17T00:00:00Z'),
    updated_at: new Date('2024-08-02T05:00:07Z'),
    object_mapping_id: 'mapping-id-123',
    object_mapping: undefined,
    ...overrides,
  } as GasSensor;

  return mockDevice;
}

/**
 * Factory to create mock GasMeterEvent (from ClickHouse)
 */
export function createMockGasMeterEvent(
  overrides?: Partial<GasMeterEvent>,
): GasMeterEvent {
  return {
    id: '74298ceb-22de-4b56-8b2b-68bde1a2685b',
    date_last_seen_utc: '2025-11-20T11:00:05.000Z',
    sn: '0813163497',
    company_code: 'demo_demo_3eb55b6e-01af-4b73-8c9c-70dc9b854a2a',
    h2s_reading: 22.0,
    co_reading: 5.0,
    o2_reading: 20.9,
    lel_reading: 0.0,
    ch4_reading: 0.0,
    co2_reading: 400.0,
    pm25_reading: 15.0,
    temperature_reading: 25.5,
    ch2o_reading: 0,
    humidity_reading: 65,
    so2_reading: 0.0,
    latitude: 22.50462,
    longitude: 114.07867,
    offline_reading: 0, // 0 = online
    source: '',
    lel_m_reading: null,
    ...overrides,
  };
}

/**
 * Factory to create mock GasMeterAlertEvent (from ClickHouse)
 */
export function createMockGasMeterAlertEvent(
  overrides?: Partial<GasMeterAlertEvent>,
): GasMeterAlertEvent {
  return {
    id: 'd8a94357-0861-47e4-ba36-4a2d9fe644da',
    event_id: '74298ceb-22de-4b56-8b2b-68bde1a2685b',
    messages: "['h2s']",
    company_code: 'demo_demo_3eb55b6e-01af-4b73-8c9c-70dc9b854a2a',
    created_at: '2025-11-20T11:10:40.000Z',
    updated_at: '2025-11-20T11:10:40.000Z',
    break_rule_operator: 'greaterThan',
    break_rule_value: 22.0,
    level: '1', // Level 1 = Major
    source: '',
    ...overrides,
  };
}

/**
 * Factory to create mock GasMeterAlertEventWithDevice (joined alert + event)
 */
export function createMockGasMeterAlertEventWithDevice(
  alertOverrides?: Partial<GasMeterAlertEvent>,
  eventOverrides?: Partial<GasMeterEvent>,
): GasMeterAlertEventWithDevice {
  const alert = createMockGasMeterAlertEvent(alertOverrides);
  const event = createMockGasMeterEvent(eventOverrides);

  return {
    ...alert,
    ...event,
  };
}

/**
 * Factory to create mock GasDeviceWithMapping (for push)
 */
export function createMockGasDeviceWithMapping(
  overrides?: Partial<GasDeviceWithMapping>,
): GasDeviceWithMapping {
  return {
    device_id: '0813163497',
    company_code: 'demo_demo_3eb55b6e-01af-4b73-8c9c-70dc9b854a2a',
    alias: 'Test Gas Sensor Space',
    name: 'Test Gas Sensor',
    created_at: '2024-04-17T00:00:00.000Z',
    updated_at: '2024-08-02T05:00:07.000Z',
    parent_type: 'floor', // Floor plan positioning
    longitude: 114.07867,
    latitude: 22.50462,
    ...overrides,
  };
}

/**
 * Factory to create array of mock GasMeterEvent
 */
export function createMockGasMeterEvents(
  count: number = 1,
  overrides?: Partial<GasMeterEvent>,
): GasMeterEvent[] {
  return Array.from({ length: count }, (_, index) =>
    createMockGasMeterEvent({
      id: `event-id-${index}`,
      sn: `device-${index}`,
      ...overrides,
    }),
  );
}

/**
 * Factory to create array of mock GasMeterAlertEvent
 */
export function createMockGasMeterAlertEvents(
  count: number = 1,
  overrides?: Partial<GasMeterAlertEvent>,
): GasMeterAlertEvent[] {
  return Array.from({ length: count }, (_, index) =>
    createMockGasMeterAlertEvent({
      id: `alert-id-${index}`,
      event_id: `event-id-${index}`,
      ...overrides,
    }),
  );
}

/**
 * Factory to create array of mock GasSensor
 */
export function createMockGasSensors(
  count: number = 1,
  overrides?: Partial<GasSensor>,
): GasSensor[] {
  return Array.from({ length: count }, (_, index) =>
    createMockGasSensor({
      device_id: `device-${index}`,
      name: `Gas Sensor ${index}`,
      ...overrides,
    }),
  );
}
