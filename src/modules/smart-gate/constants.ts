import { InOutType } from './enums/InOutType';
import { McpAlertMessage } from '../mcp/interfaces/mcp-alert-message.interface';
import { ISmartGateEventLog } from './entities/smart-gate-event-log.entity';

export const ALERT_MESSAGE_MAP: Record<InOutType, McpAlertMessage> = {
  [InOutType.IN]: {
    'en-HK': 'In',
    'zh-HK': '入',
    'zh-CN': '入',
  },
  [InOutType.OUT]: {
    'en-HK': 'OUT',
    'zh-HK': 'OUT',
    'zh-CN': 'OUT',
  },
};

export function getAlertMessageFromSmartGate(
  event: ISmartGateEventLog,
): McpAlertMessage {
  return {
    'en-HK': `Worker ${event.worker_name} (ID: ${event.employee_id}) ${event.inout_type === InOutType.IN ? 'Entered' : 'Exited'} ${event.device?.name}`,
    'zh-HK': `工人 ${event.worker_name} (ID: ${event.employee_id}) ${event.inout_type === InOutType.IN ? '入' : '出'} ${event.device?.name}`,
    'zh-CN': `工人 ${event.worker_name} (ID: ${event.employee_id}) ${event.inout_type === InOutType.IN ? '入' : '出'} ${event.device?.name}`,
  };
}
