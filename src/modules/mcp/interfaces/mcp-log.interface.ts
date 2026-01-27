import { CicDeviceCategory } from '../enums/device-category.enum';
import { CicSoftwareCategory } from '../enums/software-category.enum';

export interface McpLogEntry {
  timestamp: string;
  action: McpLogAction;
  resource: McpLogResource;
  category4S: CicDeviceCategory | CicSoftwareCategory;
  siteId: string;
  deviceSn: string;
  cicSiteId?: number;
  status: McpLogStatus;
  errorMessage?: string;
  payload?: unknown;
}

export enum McpLogAction {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
}

export enum McpLogResource {
  ALERT = 'alert',
  ALERT_MEDIA = 'alert_media',
  DEVICE = 'device',
  SOFTWARE = 'software',
}

export enum McpLogStatus {
  SUCCESS = 'success',
  ERROR = 'error',
}
