import { SmartWatch } from '../../entities/smart_watch.entity';
import { SmartWatchEvent } from '../../entities/smart-watch-event.interface';
import { SmartWatchAlertEvent } from '../../entities/smart-watch-alert-event.interface';

/**
 * Factory to create mock SmartWatch entities
 */
export function createMockSmartWatch(
  overrides?: Partial<SmartWatch>,
): SmartWatch {
  const mockWatch = {
    id: 'test-device-id-123',
    company_code: 'test-site-id',
    name: 'Test Watch',
    description: 'Test Description',
    timestamp: new Date('2025-01-01T09:00:00Z'),
    created_at: new Date('2025-01-01T08:00:00Z'),
    updated_at: new Date('2025-01-01T08:00:00Z'),
    ...overrides,
  } as SmartWatch;

  return mockWatch;
}

/**
 * Factory to create mock SmartWatchEvent
 */
export function createMockSmartWatchEvent(
  overrides?: Partial<SmartWatchEvent>,
): SmartWatchEvent {
  return {
    id: 'event-id-123',
    timestamp: '2025-01-01T09:00:00Z',
    sn: 'SN-8655078237',
    company_code: 'test-site-id',
    event: null,
    latitude: 22.3193,
    longitude: 114.1694,
    mode: 'normal',
    rssi: -70,
    battery: 85,
    heart_rate: 72,
    temperature: 36.5,
    blood_oxygen: 98,
    blood_pressure_systolic: 120,
    blood_pressure_diastolic: 80,
    step_count: 5000,
    calorie: 2000,
    distance_travel: 3.5,
    fatigue: 0,
    on_body: true,
    watch_off: false,
    helmet_off: false,
    clock_in: false,
    health_abnormal: false,
    area_in: true,
    geo_fence: true,
    standstill: false,
    fall: false,
    sos: false,
    in_boundary: [],
    restricted_zones: [],
    safety_zones: [],
    standstill_est_time: 0,
    location_id: 'location-123',
    worker_id: 'worker-123',
    floor: 1,
    ...overrides,
  };
}

/**
 * Factory to create mock SmartWatchAlertEvent
 */
export function createMockSmartWatchAlertEvent(
  overrides?: Partial<SmartWatchAlertEvent>,
): SmartWatchAlertEvent {
  return {
    id: 'alert-id-123',
    event_id: 'event-id-456',
    event_types: "['standstill']",
    trigger_time: '2025-01-01T09:00:00Z',
    ...overrides,
  };
}

/**
 * Factory to create array of mock SmartWatchEvent
 */
export function createMockSmartWatchEvents(
  count: number = 1,
  overrides?: Partial<SmartWatchEvent>,
): SmartWatchEvent[] {
  return Array.from({ length: count }, (_, index) =>
    createMockSmartWatchEvent({
      id: `event-id-${index}`,
      ...overrides,
    }),
  );
}

/**
 * Factory to create array of mock SmartWatchAlertEvent
 */
export function createMockSmartWatchAlertEvents(
  count: number = 1,
  overrides?: Partial<SmartWatchAlertEvent>,
): SmartWatchAlertEvent[] {
  return Array.from({ length: count }, (_, index) =>
    createMockSmartWatchAlertEvent({
      id: `alert-id-${index}`,
      event_id: `event-id-${index}`,
      ...overrides,
    }),
  );
}
