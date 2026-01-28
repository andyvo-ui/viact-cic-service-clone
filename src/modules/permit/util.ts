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

  return statusMap[status];
}

const buildAlertMessage = (message: string): Record<string, string> => {
  return {
    'en-HK': message,
    'zh-HK': message,
    'zh-CN': message,
  };
};

export const getPermitAlertMessage = (
  permitLog: PermitLog,
): Record<string, string> => {
  const { type, log } = permitLog;

  switch (type) {
    case PermitLogTypes.CREATE_PERMIT:
      return buildAlertMessage('Permit created');

    case PermitLogTypes.FILL_IN: {
      const data = log as FillInPermitLog | null;
      const fields = data?.fields?.join(', ');
      return buildAlertMessage(
        fields ? `Permit form updated: ${fields}` : 'Permit form updated',
      );
    }

    case PermitLogTypes.SEND_PERMIT: {
      const data = log as SendPermitLog | null;
      const receivers = data?.receivers?.join(', ');
      return buildAlertMessage(
        receivers
          ? `Permit sent to: ${receivers}`
          : 'Permit sent to recipients',
      );
    }

    case PermitLogTypes.COMMENT_PERMIT: {
      const data = log as CommentPermitLog | null;
      return buildAlertMessage(
        data?.text ? `New comment: ${data.text}` : 'New comment on permit',
      );
    }

    case PermitLogTypes.STATUS_CHANGED: {
      const data = log as StatusChangedPermitLog | null;
      const fromText = data?.from_status
        ? PermitText[data.from_status]
        : 'Unknown';
      const toText = data?.to_status ? PermitText[data.to_status] : 'Unknown';
      return buildAlertMessage(`Status changed from ${fromText} to ${toText}`);
    }

    case PermitLogTypes.CHANGED_VALID_TIME: {
      const data = log as ChangedValidTimePermitLog | null;
      return buildAlertMessage(
        `Valid time updated: ${data?.valid_start_time?.toISOString?.() ?? ''} - ${
          data?.valid_end_time?.toISOString?.() ?? ''
        }`.trim(),
      );
    }

    case PermitLogTypes.CHANGED_LOCATION: {
      const data = log as ChangedLocationPermitLog | null;
      return buildAlertMessage(
        data?.address
          ? `Permit location updated: ${data.address}`
          : 'Permit location updated',
      );
    }

    case PermitLogTypes.ATTACHMENT: {
      const data = log as AttachmentPermitLog | null;
      return buildAlertMessage(
        data?.file_name
          ? `New attachment added: ${data.file_name}`
          : 'New attachment added',
      );
    }

    case PermitLogTypes.REVOKE: {
      const data = log as RevokePermitLog | null;
      const statusText = data?.status ? PermitText[data.status] : 'Revoked';
      return buildAlertMessage(`Permit revoked (${statusText})`);
    }

    case PermitLogTypes.EXPIRED:
      return buildAlertMessage('Permit expired');

    default:
      return buildAlertMessage('Permit activity updated');
  }
};
