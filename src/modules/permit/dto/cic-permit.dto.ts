import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsInt,
  IsDate,
} from 'class-validator';
import { CicPermitStatus } from '../cic.interface';
import { plainToInstance, Transform } from 'class-transformer';
import {
  numberToStringBidirectional,
  stringToNumberBidirectional,
} from '../../../common/utils/string-hash.util';
import {
  cicStatusToPermitStatus,
  getPermitPdfFile,
  permitStatusToCicStatus,
} from '../util';
import { Permit } from '../entities/permit.entity';

export class CicPermitDto {
  @ApiProperty({
    description: 'Site ID, either cicSiteId or siteId is required',
    example: '1693279120646',
  })
  @IsNotEmpty()
  @IsString()
  siteId: string;

  @ApiProperty({
    description: 'CIC Site ID, either cicSiteId or siteId is required',
    example: 43438493849,
  })
  @IsNotEmpty()
  @IsNumber()
  cicSiteId: number;

  @ApiProperty({
    description: 'CIC Permit ID',
    example: '8403438443',
  })
  @IsNotEmpty()
  @IsString()
  epermitId: string;

  @ApiProperty({
    description: 'CIC Permit Name',
    example: 'xxx CIC Permit 1',
  })
  @IsNotEmpty()
  @IsString()
  epermitName: string;

  @ApiProperty({
    description: 'PDF file URL',
    example: 'https://xxxxx.pdf',
  })
  @IsNotEmpty()
  @IsString()
  epermitUrl: string;

  @ApiProperty({
    description:
      'Status: 1- Applied for, 2- Under approval, 3- Effective, 4- Cancelled, 5- Expired but not cancelled',
    enum: CicPermitStatus,
    example: CicPermitStatus.APPLIED_FOR,
  })
  @IsNotEmpty()
  @IsInt()
  status: CicPermitStatus;

  @ApiProperty({
    description: 'Expire Time (ISO 8601)',
    example: '2025-01-10T00:00:01+08:00',
  })
  @IsNotEmpty()
  @IsDate()
  @Transform(({ value }) => new Date(value as string))
  expirationTime: Date;

  @ApiProperty({
    description: 'Create Time (ISO 8601)',
    example: '2025-01-03T10:19:32+08:00',
  })
  @IsNotEmpty()
  @IsDate()
  @Transform(({ value }) => new Date(value as string))
  createTime: Date;

  toObject(): object {
    return {
      company_code: this.siteId || numberToStringBidirectional(this.cicSiteId),
      pId: this.epermitId,
      name: this.epermitName,
      status:
        cicStatusToPermitStatus[
          this.status as keyof typeof cicStatusToPermitStatus
        ],
      valid_end_time: this.expirationTime,
      valid_start_time: this.createTime,
      // NOTE: not exist in CIC
      // pdf_bounding_box_mapping: null,
      // created_at: null,
      // updated_at: null,
      // created_by: null,
      // file_url: null,
      // workflow_setting: null,
    };
  }

  static fromEntity(entity: Permit): CicPermitDto {
    return plainToInstance(CicPermitDto, {
      siteId: entity.company_code,
      cicSiteId: stringToNumberBidirectional(entity.company_code),
      epermitId: entity.pId,
      epermitName: entity.name,
      epermitUrl: getPermitPdfFile(entity.pId),
      status: permitStatusToCicStatus[entity.status],
      expirationTime: entity.valid_end_time,
      createTime: entity.created_at,
    });
  }
}

export class CicPermitQueryItemDto {
  @ApiProperty({ description: 'Site ID' })
  @IsString()
  siteId: string;

  @ApiProperty({ description: 'CIC Site Id' })
  @IsNumber()
  cicSiteId: number;

  @ApiProperty({ description: 'CIC Permit ID' })
  @IsString()
  epermitId: string;

  @ApiProperty({ description: 'CIC Permit Name' })
  @IsString()
  epermitName: string;

  @ApiProperty({ description: 'PDF file URL' })
  @IsString()
  epermitUrl: string;

  @ApiProperty({
    description:
      'Status: 1- Applied for, 2- Under approval, 3- Effective, 4- Cancelled, 5- Expired but not cancelled',
    enum: CicPermitStatus,
  })
  @IsNumber()
  status: CicPermitStatus;

  @ApiProperty({ description: 'Expire Time (ISO 8601)' })
  @IsString()
  expirationTime: string;

  @ApiProperty({ description: 'Create Time (ISO 8601)' })
  @IsString()
  createTime: string;
}

export class CicPermitQueryDto {
  @ApiProperty({
    description: 'Site ID, either cicSiteId or siteId is required',
    example: '1727951201338',
  })
  @IsNotEmpty()
  @IsString()
  siteId: string;

  @ApiProperty({
    description: 'CIC Site ID, either cicSiteId or siteId is required',
    example: 43438493849,
  })
  @IsNotEmpty()
  @IsNumber()
  cicSiteId: number;

  @ApiPropertyOptional({
    description:
      'Status: 1- Applied for, 2- Under approval, 3- Effective, 4- Cancelled, 5- Expired but not cancelled',
    enum: CicPermitStatus,
    example: CicPermitStatus.EFFECTIVE,
  })
  @IsOptional()
  @IsInt()
  status?: CicPermitStatus;

  @ApiPropertyOptional({
    description: 'Page number',
    example: 1,
    default: 1,
  })
  @IsOptional()
  @IsNumber()
  pageNum?: number;

  @ApiPropertyOptional({
    description: 'Number of items displayed per page',
    example: 10,
    default: 10,
  })
  @IsOptional()
  @IsNumber()
  pageSize?: number;
}
