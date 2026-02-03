import InventoryAlert, {
  InventoryAlertType,
} from '../../entities/inventory-alert.entity';
import Inventory, { INVENTORY_STATUS } from '../../entities/inventory.entity';
import {
  ObjectMapping,
  ObjectType,
} from '../../../objects-mapping/models/object_mapping.model';
import InventoryCertificate from '../../entities/inventory-certificate.entity';

/**
 * Factory to create mock InventoryAlert entities
 */
export function createMockInventoryAlert(
  overrides?: Partial<InventoryAlert>,
): InventoryAlert {
  return {
    id: 'alert-123',
    inventoryId: 'inv-123',
    alert_type: InventoryAlertType.REMINDER,
    title: 'Test Alert',
    message: 'Test message',
    company_code: 'XPC',
    equipmentId: 'EQ-001',
    category: 'forklift',
    status: INVENTORY_STATUS.CHECKING_REQUIRED,
    reminder_time: 1,
    reminder_type: 'day',
    cert_from: new Date('2024-01-01'),
    cert_to: new Date('2025-12-31'),
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides,
  } as InventoryAlert;
}

/**
 * Factory to create mock Inventory entities
 */
export function createMockInventory(overrides?: Partial<Inventory>): Inventory {
  return {
    id: 'inv-123',
    equipmentId: 'EQ-001',
    status: INVENTORY_STATUS.CHECKING_REQUIRED,
    company_code: 'XPC',
    category: 'forklift',
    examination: 'EXAM-001',
    document_ids: [],
    cert_from: new Date('2024-01-01'),
    cert_to: new Date('2025-12-31'),
    last_maintenance_date: new Date('2024-01-01'),
    enable_reminder: true,
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides,
  } as Inventory;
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

/**
 * Factory to create mock ObjectMapping entities
 */
export function createMockObjectMapping(
  overrides?: Partial<ObjectMapping>,
): ObjectMapping {
  return {
    id: 'mapping-123',
    object_id: 'inv-123',
    object_type: ObjectType.DIGITAL_TRACKING,
    parent_type: ObjectType.FLOOR,
    longitude: 114.1694,
    latitude: 22.3193,
    company_code: 'XPC',
    ...overrides,
  } as ObjectMapping;
}

/**
 * Factory to create mock InventoryCertificate entities
 */
export function createMockInventoryCertificate(
  overrides?: Partial<InventoryCertificate>,
): InventoryCertificate {
  return {
    id: 'cert-123',
    name: 'Test Certificate',
    type: 'pdf',
    size: 1024,
    url: 'https://example.com/cert.pdf',
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides,
  } as InventoryCertificate;
}
