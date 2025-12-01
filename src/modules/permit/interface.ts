// Permit-related types and enums
export type Coordinate = {
  lng: number;
  lat: number;
};

export enum PermitStatus {
  OPEN = 'open',
  WORK_STARTED = 'work_started',
  CLOSED = 'closed',
  REJECTED = 'rejected',
  REVOKED = 'revoked',
  EXPIRED = 'expired',
  DELETED = 'deleted',
  CANCELLED = 'cancelled',
  EXTENSION = 'extension',
}

export const PermitText: Record<PermitStatus, string> = {
  [PermitStatus.OPEN]: 'Open',
  [PermitStatus.WORK_STARTED]: 'Work Started',
  [PermitStatus.CLOSED]: 'Closed',
  [PermitStatus.REJECTED]: 'Rejected',
  [PermitStatus.REVOKED]: 'Revoked',
  [PermitStatus.EXPIRED]: 'Expired',
  [PermitStatus.DELETED]: 'Deleted',
  [PermitStatus.CANCELLED]: 'Cancelled',
  [PermitStatus.EXTENSION]: 'Extension',
};

// Permit User-related enums
export enum PermitUserStatus {
  ISSUED = 'issued',
  RECEIVED = 'received',
  COMPLETED = 'completed',
  EXPIRED = 'expired',
  DELETED = 'deleted',
}

export enum PermitUserTypes {
  ISSUER = 'issuer',
  APPROVER = 'approver',
  RECEIVER = 'receiver',
  VIEWER = 'viewer',
  REVOKER = 'revoker',
  CONFIRMER = 'confirmer',
}

// Permit Log-related enums and interfaces
export enum PermitLogTypes {
  DELETE_LOG = 'delete_log',
  FILL_IN = 'fill_in',
  SEND_PERMIT = 'send_permit',
  ASSIGN_PERMIT = 'assigned_permit',
  UNASSIGN_PERMIT = 'unassigned_permit',
  CREATE_PERMIT = 'create_permit',
  COMMENT_PERMIT = 'comment_permit',
  STATUS_CHANGED = 'status_changed',
  SET_ACCEPT_STATE = 'set_accept_state',
  ATTACHMENT = 'attachment',
  SEQUENTIAL_APPROVAL_CHANGED = 'sequential_approval_changed',
  CHANGED_VALID_TIME = 'changed_valid_time',
  WEBHOOK = 'webhook',
  EXPIRED = 'expired',
  SIGN = 'sign',
  UNPUBLISH_PERMIT = 'unpublish_permit',
  UPDATE_ZONE = 'update_zone',
  UPDATE_PERMIT = 'update_permit', // it will combine many logs
  CHANGED_LOCATION = 'changed_location',
  REVOKE = 'revoke',
  CLOSED = 'closed',
  CONFIRM_PERMIT = 'confirm_permit',
}

export interface FillInPermitLog {
  fields: string[];
  raw?: { field: string; label: string; oldValue: any; newValue: any }[];
}

export interface SendPermitLog {
  receivers: string[];
}

export interface AssignPermitLog {
  users: {
    email: string;
    user_type: PermitUserTypes;
    assigned_sections: string[];
  }[];
}

export interface UnassignPermitLog {
  users: {
    email: string;
    user_type: PermitUserTypes;
  }[];
}

export interface AttachmentPermitLog {
  file_name: string;
  size: number;
  file_url: string;
  ext: string;
}

export interface CreatePermitLog {
  template_id: string;
  template_name: string;
}

export interface CommentPermitLog {
  text: string;
}

export interface StatusChangedPermitLog {
  from_status: PermitStatus;
  to_status: PermitStatus;
}

export interface SetAcceptStatePermitLog {
  is_accepted: boolean;
  user_type: PermitUserTypes;
  reason?: string;
}

export interface SequentialApprovalChanged {
  new_mode: boolean;
}

export interface SignPermitLog {
  section_id: string;
  name: string;
  job_title: string;
  image_url: string;
  signed_at: string;
}

export interface UpdatePermitLogs {
  logs: {
    type: PermitLogTypes;
    data:
      | FillInPermitLog
      | StatusChangedPermitLog
      | ChangedValidTimePermitLog
      | ChangedLocationPermitLog;
  }[];
}

export interface RevokePermitLog {
  status: PermitStatus;
}

export interface ChangedValidTimePermitLog {
  valid_start_time: Date;
  valid_end_time: Date;
}

export interface ChangedLocationPermitLog {
  address: string;
}

// Permit User interface
export type IPermitUser = {
  id: string;
  user_id: string;
  user_email: string;
  user_name: string;
  permit_id: number;
  type: PermitUserTypes;
  assigned_sections: string[];
  is_accepted: boolean | null;
  order: number;
  created_at: Date;
  updated_at: Date;
};

// Zone interface
export type IZone = {
  id?: string;
  coordinates: Coordinate[];
  name: string;
  color: string;
};

// Permit Log interface
export interface IPermitLog {
  id?: string;
  permit_id: number;
  created_by_id: string;
  created_by_email: string;
  created_by_name: string;
  timestamps: number;
  type: PermitLogTypes;
  log:
    | FillInPermitLog
    | SendPermitLog
    | CreatePermitLog
    | CommentPermitLog
    | StatusChangedPermitLog
    | SetAcceptStatePermitLog
    | AssignPermitLog
    | UnassignPermitLog
    | AttachmentPermitLog
    | SequentialApprovalChanged
    | SignPermitLog
    | ChangedValidTimePermitLog
    | ChangedLocationPermitLog
    | UpdatePermitLogs;
}

// Permit Workflow Setting interface
export interface IPermitWorkflowSetting {
  is_approver_select_next_recipient?: boolean;
  is_sign_off_required?: boolean; // if true, When create, approve, reject, revoke. Sign have required
  is_single_approval_sufficient?: boolean;
  auto_change_to_work_started_when_approved?: boolean; // Automatically change status to work_started when permit is approved
  auto_closed_when_expired?: boolean; // Automatically change status to closed when permit exceeds valid time
  add_revokers_needed?: boolean;
  is_valid_time_non_editable?: boolean; // Prevent editing of valid time
}

// Signature Request interface
export interface ISignatureRequest {
  name: string;
  job_title: string;
  image_url: string;
}

export interface IPermitFormConfigField {
  field: string;
  label: string;
  order: number;
  component: PERMIT_INPUT_TYPES;
  value: string;
  componentProps: {
    extraProps?: {
      columns?: {
        titleHead: string;
        dataType: 'TEXT' | 'TEXT_INPUT' | 'CHECK_BOX';
      }[];
      rows?: { value: string }[][];
    };
    options?: { label: string; value: string; valueField: boolean }[];
    optionsString?: string;
  };
  disabled: false;
  rules: {
    isRequired: boolean;
  };
}

export interface IPermitConfig {
  sections: {
    role: PermitUserTypes | 'all_users';
    title: string;
    description: string;
    section: string;
    order: number;
    fields: IPermitFormConfigField[];
    isSignatureSection?: boolean;
  }[];
}

export type PermitFormData = {
  [key: string]:
    | string
    | {
        signatures: {
          name: string;
          job_title: string;
          image_url: string;
          signed_at: string;
          user_id: string;
        }[];
      } // key is section id
    | { [key: string]: boolean };
};

export enum PERMIT_INPUT_TYPES {
  TEXT_INPUT = 'TEXT_INPUT',
  SELECT_BOX = 'SELECT_BOX',
  DROPDOWN = 'DROPDOWN',
  DATE = 'DATE',
  TITLE_DESCRIPTION = 'TITLE_DESCRIPTION',
  TABLE = 'TABLE',
  IMAGES_UPLOAD = 'IMAGES_UPLOAD',
  IMAGES_CATEGORY = 'IMAGES_CATEGORY',
  SIGNATURE_SECTION = 'SIGNATURE_SECTION',
}

export interface IPermitBoundingBoxMapping {
  fieldId: string;
  type: PERMIT_INPUT_TYPES;
  page: number;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fontSize?: number;
  description?: string;
  optionValue?: string;
  options?: {
    value: string;
    x: number;
    y: number;
    width: number;
    height: number;
    textInput?: {
      x: number;
      y: number;
      width: number;
      height: number;
    };
  }[];
  style?: 'tick' | 'circle';
  signatures?: Array<
    Array<{
      key: string;
      x: number;
      y: number;
      width: number;
      height: number;
      page?: number;
      align?: 'left' | 'center' | 'right';
    }>
  >;
}
