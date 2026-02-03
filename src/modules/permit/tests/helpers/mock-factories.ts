import { PermitLog } from '../../entities/permit_log.entity';
import { Permit, PermitStatus } from '../../entities/permit.entity';
import { PermitLogTypes } from '../../interface';

/**
 * Factory to create mock PermitLog entities
 */
export function createMockPermitLog(overrides?: Partial<PermitLog>): PermitLog {
  return {
    id: 'log-123',
    permit_id: 456,
    type: PermitLogTypes.EXPIRED,
    log: {},
    created_by_id: 'user-1',
    created_by_email: 'test@example.com',
    created_by_name: 'Test User',
    timestamps: Math.floor(new Date('2024-01-28T00:00:00Z').getTime() / 1000), // 2024-01-28 00:00:00 in seconds
    permit: createMockPermit(),
    ...overrides,
  } as PermitLog;
}

/**
 * Factory to create mock Permit entities
 */
export function createMockPermit(overrides?: Partial<Permit>): Permit {
  return {
    id: 456,
    pId: 'PERMIT-001',
    name: 'Test Permit',
    desc: 'Test Description',
    template_id: 'template-1',
    company_code: 'SITE-123',
    valid_start_time: new Date('2024-01-01T00:00:00+08:00'),
    valid_end_time: new Date('2024-01-27T23:59:59+08:00'),
    language: 'en',
    enabled_sequential_approval: false,
    status: PermitStatus.EXPIRED,
    address: '123 Test St',
    is_draft: false,
    zones: [],
    form_config: {},
    form_data: {},
    pdf_bounding_box_mapping: null,
    created_at: new Date('2024-01-01T00:00:00+08:00'),
    updated_at: new Date('2024-01-27T00:00:00+08:00'),
    created_by: 'user-1',
    file_url: '',
    workflow_setting: {},
    ...overrides,
  } as Permit;
}

/**
 * Helper to create future date (n days from now)
 */
export function createFutureDate(days: number): Date {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}

/**
 * Helper to create past date (n days ago)
 */
export function createPastDate(days: number): Date {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
}
