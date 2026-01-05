export interface McpAlertMessage {
  'en-HK': string;
  'zh-HK': string;
  'zh-CN': string;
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

export interface McpAlert {
  category4S: string;
  siteId: string;
  cicSiteId?: number;
  deviceSn?: string;
  pushAt: string;
  alertProperties: McpAlertProperties;
  additionalProperties?: McpAlertAdditionalProperties;
}

export interface McpAlertUpdate {
  category4S: string;
  siteId: string;
  cicSiteId?: number;
  deviceSn?: string;
  pushAt?: string;
  alertProperties: Partial<McpAlertProperties> & { alertId: string };
  additionalProperties?: McpAlertAdditionalProperties;
}

export interface McpAlertMedia {
  alertId: string;
  pushAt: string;
  videoUrl: string;
}
