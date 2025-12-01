import {
  Table,
  Column,
  Model,
  PrimaryKey,
  ForeignKey,
  BelongsTo,
  DataType,
} from 'sequelize-typescript';
import { Permit } from './permit.entity';
import {
  AssignPermitLog,
  AttachmentPermitLog,
  ChangedLocationPermitLog,
  ChangedValidTimePermitLog,
  CommentPermitLog,
  CreatePermitLog,
  FillInPermitLog,
  PermitLogTypes,
  RevokePermitLog,
  SendPermitLog,
  SequentialApprovalChanged,
  SetAcceptStatePermitLog,
  SignPermitLog,
  StatusChangedPermitLog,
  UnassignPermitLog,
  UpdatePermitLogs,
} from '../interface';
import { PermitUser } from './permit_user.entity';

@Table({
  tableName: 'permit_logs',
  timestamps: false,
})
export class PermitLog extends Model<PermitLog> {
  @PrimaryKey
  @Column
  declare id: string;

  @ForeignKey(() => Permit)
  @Column
  declare permit_id: number;

  // used for sort
  @Column({ type: DataType.JSON })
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
    // | CreatePermitWebhookDTO
    | SignPermitLog
    | ChangedValidTimePermitLog
    | ChangedLocationPermitLog
    | UpdatePermitLogs
    | RevokePermitLog
    | null;

  @Column({ type: DataType.STRING })
  declare type: PermitLogTypes;

  @Column
  declare created_by_id: string;

  @Column
  declare created_by_email: string;

  @Column
  declare created_by_name: string;

  @Column
  declare timestamps: number;

  @BelongsTo(() => Permit, {
    foreignKey: 'permit_id',
    targetKey: 'id',
  })
  declare permit: Permit | null;
}
