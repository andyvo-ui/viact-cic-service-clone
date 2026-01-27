import { CicDeviceCategory } from '../enums/device-category.enum';
import { CicSoftwareCategory } from '../enums/software-category.enum';
import { McpAlertMessage } from './mcp-alert-message.interface';

/**
 * Base data structure for MCP (Master Control Panel) entities
 * Used for both devices/alerts and software
 */
export interface McpBaseData {
  deviceSn?: string;
  siteId: string;
  category4S: CicDeviceCategory | CicSoftwareCategory;
  cicSiteId?: number;
}

export interface McpAlertProperties {
  alertId: string;
  alertType: string;
  alertLevel: number;
  alertStatus: number;
  alertMessage: McpAlertMessage;
  alertTime: string;
  alertNum?: number;
}

export interface McpAlertAdditionalProperties {
  thresholdMax?: number | null;
  thresholdMin?: number | null;
  imageUrl?: string;
  triggerPersonnel?: Record<string, unknown> | string;
  alertDistance?: Record<string, unknown>;
  licensePlate?: string;
  processTime?: string;
  processPerson?: string;
  processRemarks?: string;
  gatewayId?: string | null;
  longitude?: number | string | null;
  latitude?: number | string | null;
  speed?: number | null;
  mileage?: number | null;
  cells?: string | null;
  description?: string | null;
  fileIndex?: string | null;
  battery?: number | null;
  heartRate?: number | null;
  temperature?: number | null;
  bloodOxygen?: number | null;
  bloodPressureSystolic?: number | null;
  bloodPressureDiastolic?: number | null;
  stepCount?: number | null;
  calorie?: number | null;
  distanceTravel?: number | null;
  fatigue?: number | null;
  onBody?: boolean | null;
  watchOff?: boolean | null;
  helmetOff?: boolean | null;
  clockIn?: boolean | null;
  healthAbnormal?: boolean | null;
  areaIn?: boolean | null;
  geoFence?: boolean | null;
  standstill?: boolean | null;
  fall?: boolean | null;
  sos?: boolean | null;
  inBoundary?: string[] | string;
  restrictedZones?: string[] | string;
  safetyZones?: string[] | string;
  standstillEstTime?: number;
  locationId?: string;
  workerId?: string | null;
  floor?: number;
  rssi?: number | null;
  mode?: string | null;
  notifyRecipient?: {
    name: string;
    phone: string;
  };
}

export interface McpAlert extends McpBaseData {
  deviceSn: string; // Override to be required for alerts
  pushAt: string;
  alertProperties: McpAlertProperties;
  additionalProperties?: McpAlertAdditionalProperties;
}

export interface McpAlertUpdate extends McpBaseData {
  deviceSn: string; // Override to be required for alerts
  pushAt?: string;
  alertProperties: Partial<McpAlertProperties>;
  additionalProperties?: McpAlertAdditionalProperties;
}

export interface McpAlertMedia extends McpBaseData {
  deviceSn: string; // Override to be required for alerts
  alertId: string;
  pushAt: string;
  videoUrl: string;
}
