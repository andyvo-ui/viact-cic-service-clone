import { QueryDevicesDto } from '../dto/device-query.dto';
import type { McpDevice } from '../../mcp/interfaces/mcp-device.interface';
import type { PaginationResult } from '../../../common/services/pagination.service';

export interface DeviceFetchService {
  getDevices(query: QueryDevicesDto): Promise<PaginationResult<McpDevice>>;

  getDeviceBySn(deviceSn: string, siteId: string): Promise<McpDevice>;
}
