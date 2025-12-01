import {
  Table,
  Column,
  Model,
  CreatedAt,
  UpdatedAt,
  PrimaryKey,
  ForeignKey,
  HasOne,
  DeletedAt,
  DataType,
} from 'sequelize-typescript';
import * as _ from 'lodash';
import { PermitCategory } from './permit_category.entity';
import type {
  IPermitBoundingBoxMapping,
  IPermitConfig,
  IPermitWorkflowSetting,
} from '../interface';

@Table({
  tableName: 'permit_templates',
  timestamps: true,
})
export class PermitTemplate extends Model<PermitTemplate> {
  @PrimaryKey
  @Column
  declare id: string;

  @Column
  declare name: string;

  @Column
  declare desc: string;

  @HasOne(() => PermitCategory)
  declare category: PermitCategory | null;

  @ForeignKey(() => PermitCategory)
  @Column
  declare category_id: string;

  @Column
  declare language: string;

  @Column({ type: DataType.JSON })
  declare form_config: IPermitConfig;

  @Column
  declare company_code: string;

  // mapping of the form data to the PDF template
  @Column({ type: DataType.JSON })
  declare pdf_bounding_box_mapping: IPermitBoundingBoxMapping[] | null;

  @CreatedAt
  @Column
  declare created_at: Date;

  @UpdatedAt
  @Column
  declare updated_at: Date;

  @DeletedAt
  @Column({ type: DataType.DATE })
  declare deleted_at?: Date | null;

  @Column({ type: DataType.JSON })
  declare workflow_setting: IPermitWorkflowSetting;
}
