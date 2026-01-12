import { CicDeviceCategory } from '../enums/device-category.enum';

export interface McpAlertMessage {
  'en-HK': string;
  'zh-HK': string;
  'zh-CN': string;
}

export interface McpBaseData {
  siteId: string;
  category4S: CicDeviceCategory;
  deviceSn: string;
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
  imageUrl?: string;
  notifyRecipient?: Record<string, unknown>;
  triggerPersonnel?: Record<string, unknown> | string;
  alertDistance?: Record<string, unknown>;
  licensePlate?: string;
  processTime?: string;
  processPerson?: string;
  processRemarks?: string;
}

export interface McpAlert extends McpBaseData {
  pushAt: string;
  alertProperties: McpAlertProperties;
  additionalProperties?: McpAlertAdditionalProperties;
}

export interface McpAlertUpdate extends McpBaseData {
  pushAt?: string;
  alertProperties: Partial<McpAlertProperties> & { alertId: string };
  additionalProperties?: McpAlertAdditionalProperties;
}

export interface McpAlertMedia extends McpBaseData {
  alertId: string;
  pushAt: string;
  videoUrl: string;
}
