import { AlertMessageDto } from '../dto/alert-response.dto';

/**
 * Alert item type for pagination response
 */
export interface AlertItem {
  siteId: string;
  cicSiteId: number | null;
  deviceSn: string;
  pushTime: string | null;
  alertId: string;
  alertType: number;
  alertLevel: number;
  alertMessage: AlertMessageDto | null;
  alertTime: string | null;
  alertNum: number | null;
  metadata: null;
}
