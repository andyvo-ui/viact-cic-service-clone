import { CicPermitStatus } from './cic.interface';
import {
  AttachmentPermitLog,
  ChangedLocationPermitLog,
  ChangedValidTimePermitLog,
  CommentPermitLog,
  FillInPermitLog,
  PermitLogTypes,
  PermitStatus,
  PermitText,
  RevokePermitLog,
  SendPermitLog,
  StatusChangedPermitLog,
} from './interface';
import { PermitLog } from './entities/permit_log.entity';
import { EPermitStatus } from '../mcp/enums/epermit-status.enum';
import type { McpAlertMessage } from '../mcp/interfaces/mcp-alert-message.interface';

/**
 * Maps CicPermitStatus to PermitStatus
 * CIC only has 5 statuses: APPLIED_FOR, UNDER_APPROVAL, EFFECTIVE, CANCELLED, EXPIRED_NOT_CANCELLED
 */
export const cicStatusToPermitStatus = {
  [CicPermitStatus.APPLIED_FOR]: PermitStatus.OPEN,
  [CicPermitStatus.UNDER_APPROVAL]: PermitStatus.WORK_STARTED,
  [CicPermitStatus.EFFECTIVE]: PermitStatus.CLOSED,
  [CicPermitStatus.CANCELLED]: PermitStatus.CANCELLED,
  [CicPermitStatus.EXPIRED_NOT_CANCELLED]: PermitStatus.EXPIRED,
};

/**
 * Maps PermitStatus to CicPermitStatus
 * CIC only supports 5 statuses, so some Viact statuses are mapped to equivalent CIC statuses:
 * - REJECTED, REVOKED, DELETED → CANCELLED (all represent invalid/terminated permits)
 * - EXTENSION → EFFECTIVE (extension means permit is still active/effective)
 */
export const permitStatusToCicStatus = {
  [PermitStatus.OPEN]: CicPermitStatus.APPLIED_FOR,
  [PermitStatus.WORK_STARTED]: CicPermitStatus.UNDER_APPROVAL,
  [PermitStatus.CLOSED]: CicPermitStatus.EFFECTIVE,
  [PermitStatus.REJECTED]: CicPermitStatus.CANCELLED, // Rejected permit is treated as cancelled in CIC
  [PermitStatus.REVOKED]: CicPermitStatus.CANCELLED, // Revoked permit is treated as cancelled in CIC
  [PermitStatus.EXPIRED]: CicPermitStatus.EXPIRED_NOT_CANCELLED,
  [PermitStatus.DELETED]: CicPermitStatus.CANCELLED, // Deleted permit is treated as cancelled in CIC
  [PermitStatus.CANCELLED]: CicPermitStatus.CANCELLED,
  [PermitStatus.EXTENSION]: CicPermitStatus.EFFECTIVE, // Extension means permit is still effective/active
};

/**
 * Maps CicPermitStatus to PermitStatus
 * @param cicStatus - The CIC permit status (number enum)
 * @returns The corresponding PermitStatus or undefined if not mapped
 */
export function getViactPermitStatus(
  cicStatus?: CicPermitStatus,
): PermitStatus | undefined {
  if (cicStatus === undefined || cicStatus === null) {
    return undefined;
  }
  return cicStatusToPermitStatus[cicStatus];
}

export const getPermitPdfFile = (pId: string) => {
  return `${process.env.APP_URL}/api/v1.0.0/measurementTypes/E_Permit/permit-pdf/${pId}`;
};

/**
 * Maps internal PermitStatus to CIC EPermitStatus enum
 * Used for transforming Permit entities to McpSoftware format
 *
 * Mapping logic:
 * - OPEN → APPLIED_FOR (permit has been created/applied for)
 * - WORK_STARTED → UNDER_APPROVAL (work has started, under review)
 * - CLOSED → EFFECTIVE (permit is active and effective)
 * - REJECTED → REJECTED (permit was rejected)
 * - REVOKED → CANCELLED (permit was revoked/cancelled)
 * - EXPIRED → EXPIRED_NOT_CANCELLED (permit has expired)
 * - DELETED → CANCELLED (deleted permits treated as cancelled)
 * - CANCELLED → CANCELLED (permit was cancelled)
 * - EXTENSION → EFFECTIVE (extension means permit is still active)
 *
 * @param status - Internal PermitStatus enum value
 * @returns Corresponding EPermitStatus enum value
 */
export function mapPermitStatusToEPermitStatus(
  status: PermitStatus,
  isDraft: boolean = false,
): EPermitStatus {
  const statusMap: Record<PermitStatus, EPermitStatus> = {
    [PermitStatus.OPEN]: EPermitStatus.APPLIED_FOR,
    [PermitStatus.WORK_STARTED]: EPermitStatus.UNDER_APPROVAL,
    [PermitStatus.CLOSED]: EPermitStatus.EFFECTIVE,
    [PermitStatus.REJECTED]: EPermitStatus.REJECTED,
    [PermitStatus.REVOKED]: EPermitStatus.CANCELLED,
    [PermitStatus.EXPIRED]: EPermitStatus.EXPIRED_NOT_CANCELLED,
    [PermitStatus.DELETED]: EPermitStatus.CANCELLED,
    [PermitStatus.CANCELLED]: EPermitStatus.CANCELLED,
    [PermitStatus.EXTENSION]: EPermitStatus.EFFECTIVE,
  };

  if (isDraft) {
    return EPermitStatus.DRAFT;
  }

  return statusMap[status];
}

/**
 * Builds a multi-language alert message with all 3 required languages
 * @param enHK - English (Hong Kong) message
 * @param zhHK - Traditional Chinese (Hong Kong) message
 * @param zhCN - Simplified Chinese (China) message
 * @returns McpAlertMessage with all required language keys
 */
const buildAlertMessage = (
  enHK: string,
  zhHK: string,
  zhCN: string,
): McpAlertMessage => {
  return {
    'en-HK': enHK,
    'zh-HK': zhHK,
    'zh-CN': zhCN,
  };
};

/**
 * Generates multi-language alert message for permit log
 * Ensures all 3 required languages are always present: en-HK, zh-HK, zh-CN
 * @param permitLog - The permit log entity
 * @returns McpAlertMessage with all required language keys
 */
export const getPermitAlertMessage = (
  permitLog: PermitLog,
): McpAlertMessage => {
  const { type, log } = permitLog;

  switch (type) {
    case PermitLogTypes.CREATE_PERMIT:
      return buildAlertMessage(
        'Permit created',
        '許可證已創建',
        '许可证已创建',
      );

    case PermitLogTypes.FILL_IN: {
      const data = log as FillInPermitLog | null;
      const fields = data?.fields?.join(', ');
      if (fields) {
        return buildAlertMessage(
          `Permit form updated: ${fields}`,
          `許可證表格已更新: ${fields}`,
          `许可证表格已更新: ${fields}`,
        );
      }
      return buildAlertMessage(
        'Permit form updated',
        '許可證表格已更新',
        '许可证表格已更新',
      );
    }

    case PermitLogTypes.SEND_PERMIT: {
      const data = log as SendPermitLog | null;
      const receivers = data?.receivers?.join(', ');
      if (receivers) {
        return buildAlertMessage(
          `Permit sent to: ${receivers}`,
          `許可證已發送至: ${receivers}`,
          `许可证已发送至: ${receivers}`,
        );
      }
      return buildAlertMessage(
        'Permit sent to recipients',
        '許可證已發送至收件人',
        '许可证已发送至收件人',
      );
    }

    case PermitLogTypes.COMMENT_PERMIT: {
      const data = log as CommentPermitLog | null;
      if (data?.text) {
        return buildAlertMessage(
          `New comment: ${data.text}`,
          `新評論: ${data.text}`,
          `新评论: ${data.text}`,
        );
      }
      return buildAlertMessage(
        'New comment on permit',
        '許可證新評論',
        '许可证新评论',
      );
    }

    case PermitLogTypes.STATUS_CHANGED: {
      const data = log as StatusChangedPermitLog | null;
      const fromText = data?.from_status
        ? PermitText[data.from_status]
        : 'Unknown';
      const toText = data?.to_status ? PermitText[data.to_status] : 'Unknown';
      return buildAlertMessage(
        `Status changed from ${fromText} to ${toText}`,
        `狀態已從 ${fromText} 更改為 ${toText}`,
        `状态已从 ${fromText} 更改为 ${toText}`,
      );
    }

    case PermitLogTypes.CHANGED_VALID_TIME: {
      const data = log as ChangedValidTimePermitLog | null;
      const timeRange = `${data?.valid_start_time?.toISOString?.() ?? ''} - ${
        data?.valid_end_time?.toISOString?.() ?? ''
      }`.trim();
      return buildAlertMessage(
        `Valid time updated: ${timeRange}`,
        `有效時間已更新: ${timeRange}`,
        `有效时间已更新: ${timeRange}`,
      );
    }

    case PermitLogTypes.CHANGED_LOCATION: {
      const data = log as ChangedLocationPermitLog | null;
      if (data?.address) {
        return buildAlertMessage(
          `Permit location updated: ${data.address}`,
          `許可證位置已更新: ${data.address}`,
          `许可证位置已更新: ${data.address}`,
        );
      }
      return buildAlertMessage(
        'Permit location updated',
        '許可證位置已更新',
        '许可证位置已更新',
      );
    }

    case PermitLogTypes.ATTACHMENT: {
      const data = log as AttachmentPermitLog | null;
      if (data?.file_name) {
        return buildAlertMessage(
          `New attachment added: ${data.file_name}`,
          `已添加新附件: ${data.file_name}`,
          `已添加新附件: ${data.file_name}`,
        );
      }
      return buildAlertMessage(
        'New attachment added',
        '已添加新附件',
        '已添加新附件',
      );
    }

    case PermitLogTypes.REVOKE: {
      const data = log as RevokePermitLog | null;
      const statusText = data?.status ? PermitText[data.status] : 'Revoked';
      return buildAlertMessage(
        `Permit revoked (${statusText})`,
        `許可證已撤銷 (${statusText})`,
        `许可证已撤销 (${statusText})`,
      );
    }

    case PermitLogTypes.EXPIRED:
      return buildAlertMessage(
        'Permit expired',
        '許可證已過期',
        '许可证已过期',
      );

    default:
      return buildAlertMessage(
        'Permit activity updated',
        '許可證活動已更新',
        '许可证活动已更新',
      );
  }
};
