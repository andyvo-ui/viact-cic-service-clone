import {
  Table,
  Column,
  Model,
  CreatedAt,
  PrimaryKey,
  UpdatedAt,
} from 'sequelize-typescript';

@Table({
  tableName: 'permit_signatures',
  timestamps: true,
})
export class PermitSignature extends Model<PermitSignature> {
  @PrimaryKey
  @Column
  declare id: string;

  @Column
  declare user_id: string;

  @Column
  declare name: string;

  @Column
  declare job_title: string;

  @Column
  declare company_code: string;

  @Column
  declare image_url: string;

  @CreatedAt
  @Column
  declare created_at: Date;

  @UpdatedAt
  @Column
  declare updated_at: Date;
}
