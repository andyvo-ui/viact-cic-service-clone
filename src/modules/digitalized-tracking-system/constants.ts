import { CicSoftwareCategory } from '../mcp/enums/software-category.enum';
import { McpAlertMessage } from '../mcp/interfaces/mcp-alert-message.interface';
import { AlertTypeCode } from './enums/alert-type-code.enum';

/**
 * Mapping from Inventory status to CIC deviceStatus
 * 0 - Inactive, 1 - Active
 */
export const INVENTORY_STATUS_TO_DEVICE_STATUS: Record<string, number> = {
  CHECKING_REQUIRED: 0,
  CHECKING: 1,
  CHECKED: 1,
  EXPIRED: 0,
  LOST: 0,
};

/**
 * Mapping from Inventory status to CIC checkStatus
 * 0 - Pending inspection, 1 - Inspection Passed, 2 - Inspection failed
 */
export const INVENTORY_STATUS_TO_CHECK_STATUS: Record<string, number> = {
  CHECKING_REQUIRED: 0, // Pending
  CHECKING: 0,
  CHECKED: 1, // Passed
  EXPIRED: 2, // Failed
  LOST: 2,
};

/**
 * Mapping from Inventory category to CIC equipment type
 * 1 - Forklift, etc.
 * Note: Extend this mapping based on actual category values in database
 */
export const CATEGORY_TO_EQUIPMENT_TYPE: Record<string, number> = {
  forklift: 1,
  loader: 1,
  crane: 2,
  excavator: 1,
  // Add more mappings as needed based on actual data
};

/**
 * Mapping from Inventory category to CIC machine type
 * 1 - Loader, 2 - Crane, etc.
 * Note: Extend this mapping based on actual category values in database
 */
export const CATEGORY_TO_MACHINE_TYPE: Record<string, number> = {
  forklift: 1,
  loader: 1,
  crane: 2,
  excavator: 1,
  // Add more mappings as needed based on actual data
};

/**
 * Alert type messages (multilingual)
 */
export const ALERT_TYPE_MAP: Record<AlertTypeCode, McpAlertMessage> = {
  [AlertTypeCode.FAILURE_INSPECT_ON_TIME]: {
    'en-HK': 'Failure to inspect within the prescribed time limit',
    'zh-HK': '未能在規定時間內檢查',
    'zh-CN': '未能在规定时间内检查',
  },
  [AlertTypeCode.CHECK_REMINDERS]: {
    'en-HK': 'Check reminders',
    'zh-HK': '檢查提醒',
    'zh-CN': '检查提醒',
  },
  [AlertTypeCode.CERTIFICATE_EXPIRATION]: {
    'en-HK': 'Certificate Expiration',
    'zh-HK': '證件過期',
    'zh-CN': '证件过期',
  },
  [AlertTypeCode.OTHERS]: {
    'en-HK': 'Others',
    'zh-HK': '其他',
    'zh-CN': '其他',
  },
};

/**
 * Calculate certificate status based on expiry date
 * According to CIC docs:
 * 0 - normal
 * 1 - Expired
 * 2 - Expires in 7 days
 * 3 - Expires in 30 days
 * 4 - Expires in half a year
 * 5 - Expires in 1 year
 *
 * @param certTo Certificate expiry date
 * @returns Certificate status code
 */
export function calculateCertificateStatus(certTo: Date | null): number {
  if (!certTo) return 0; // Normal

  const now = new Date();
  // Set time to start of day for accurate day comparison
  const certToDate = new Date(certTo);
  certToDate.setHours(0, 0, 0, 0);
  const nowDate = new Date(now);
  nowDate.setHours(0, 0, 0, 0);

  const daysUntilExpiry = Math.floor(
    (certToDate.getTime() - nowDate.getTime()) / (1000 * 60 * 60 * 24),
  );

  // Check in order of priority (most urgent first)
  // According to docs: 0-normal, 1-Expired, 2-Expires in 7 days, 3-Expires in 30 days, 4-Expires in half a year, 5-Expires in 1 year
  if (daysUntilExpiry < 0) return 1; // Expired (already past expiry date)
  if (daysUntilExpiry === 0) return 1; // Expired (today is expiry date, considered expired)
  if (daysUntilExpiry <= 7) return 2; // Expires in 7 days (1-7 days remaining)
  if (daysUntilExpiry <= 30) return 3; // Expires in 30 days (8-30 days remaining)
  if (daysUntilExpiry <= 180) return 4; // Expires in half a year (31-180 days remaining)
  if (daysUntilExpiry <= 365) return 5; // Expires in 1 year (181-365 days remaining)
  return 0; // Normal (> 365 days remaining)
}

/**
 * Map Inventory status to device status
 */
export function mapInventoryStatusToDeviceStatus(status: string): number {
  // Normalize status to uppercase for case-insensitive matching
  const normalizedStatus = status?.toUpperCase() || '';
  return INVENTORY_STATUS_TO_DEVICE_STATUS[normalizedStatus] ?? 1;
}

/**
 * Map Inventory status to check status
 */
export function mapInventoryStatusToCheckStatus(status: string): number {
  // Normalize status to uppercase for case-insensitive matching
  const normalizedStatus = status?.toUpperCase() || '';
  return INVENTORY_STATUS_TO_CHECK_STATUS[normalizedStatus] ?? 0;
}

/**
 * Map category to equipment type
 */
export function mapCategoryToType(category: string | null): number {
  if (!category) return 0;
  return CATEGORY_TO_EQUIPMENT_TYPE[category.toLowerCase()] ?? 0;
}

/**
 * Map category to machine type
 */
export function mapCategoryToMachineType(category: string | null): number {
  if (!category) return 0;
  return CATEGORY_TO_MACHINE_TYPE[category.toLowerCase()] ?? 0;
}

/**
 * Format date to ISO 8601 format (YYYY-MM-DD)
 */
export function formatDate(date: Date | null): string | null {
  if (!date) return null;
  return new Date(date).toISOString().split('T')[0];
}

/**
 * Get category 4S for digitalized tracking system
 */
export function getDigitalizedTrackingCategory4S(): CicSoftwareCategory {
  return CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM;
}

/**
 * Determine alert type based on inventory status and dates
 */
export function determineAlertType(
  inventory: {
    status: string;
    cert_to: Date | null;
    last_maintenance_date: Date | null;
  },
  reminder?: { time: number; type: string },
): string {
  const now = new Date();

  // Check certificate expiration
  if (inventory.cert_to) {
    const certTo = new Date(inventory.cert_to);
    const daysUntilExpiry = Math.floor(
      (certTo.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
    );

    if (inventory.status === 'EXPIRED' || daysUntilExpiry <= 30) {
      return AlertTypeCode.CERTIFICATE_EXPIRATION;
    }
  }

  // Check if inspection is overdue
  if (inventory.last_maintenance_date) {
    const daysSinceLastMaintenance = Math.floor(
      (now.getTime() - new Date(inventory.last_maintenance_date).getTime()) /
        (1000 * 60 * 60 * 24),
    );

    // If more than 90 days (3 months) since last maintenance
    if (daysSinceLastMaintenance > 90) {
      return AlertTypeCode.FAILURE_INSPECT_ON_TIME;
    }
  }

  return AlertTypeCode.CHECK_REMINDERS;
}
