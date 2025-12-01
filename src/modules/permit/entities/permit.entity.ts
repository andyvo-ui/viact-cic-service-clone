import {
  Table,
  Column,
  Model,
  CreatedAt,
  UpdatedAt,
  PrimaryKey,
  DataType,
  HasOne,
  HasMany,
} from 'sequelize-typescript';
import { PermitCategory } from './permit_category.entity';
import { PermitUser } from './permit_user.entity';
import { PermitLog } from './permit_log.entity';

import type {
  IPermitBoundingBoxMapping,
  IPermitConfig,
  IPermitWorkflowSetting,
  IZone,
  PermitFormData,
} from '../interface';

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

@Table({
  tableName: 'permits',
  timestamps: true,
})
export class Permit extends Model<Permit> {
  @PrimaryKey
  @Column({ type: DataType.INTEGER, autoIncrement: true })
  declare id: number;

  @Column
  declare pId: string;

  @Column
  declare name: string;

  @Column
  declare desc: string;

  @Column
  declare template_id: string;

  @HasOne(() => PermitCategory)
  declare category: PermitCategory | null;

  // @ForeignKey(() => PermitCategory)
  // @Column
  // declare category_id: string;

  @Column
  declare company_code: string;

  @Column
  declare valid_start_time: Date;

  @Column
  declare valid_end_time: Date;

  @Column
  declare language: string;

  @Column
  declare enabled_sequential_approval: boolean;

  @Column({
    type: DataType.ENUM(...Object.values(PermitStatus)),
  })
  declare status: PermitStatus;

  @Column
  declare address: string;

  @Column
  declare is_draft: boolean;

  @HasOne(() => PermitUser)
  declare me: PermitUser;

  @HasMany(() => PermitUser, {
    foreignKey: 'permit_id',
    sourceKey: 'id',
  })
  declare users: PermitUser[];

  @HasMany(() => PermitLog, {
    foreignKey: 'permit_id',
    sourceKey: 'id',
  })
  declare logs: PermitLog[];

  @Column({ type: DataType.JSON })
  declare zones: IZone[];

  @Column({ type: DataType.JSON })
  declare form_config: IPermitConfig;

  @Column({ type: DataType.JSON })
  declare form_data: PermitFormData;

  // mapping of the form data to the PDF template
  @Column({ type: DataType.JSON })
  declare pdf_bounding_box_mapping: IPermitBoundingBoxMapping[] | null;

  @CreatedAt
  @Column
  declare created_at: Date;

  @UpdatedAt
  @Column
  declare updated_at: Date;

  @Column
  declare created_by: string;

  @Column
  declare file_url: string;

  @Column({ type: DataType.JSON })
  declare workflow_setting: IPermitWorkflowSetting;
}
