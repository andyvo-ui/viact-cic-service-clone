import { ApiProperty } from '@nestjs/swagger';
import { plainToInstance, Transform } from 'class-transformer';
import { IsDate, IsNotEmpty, IsNumber, IsString } from 'class-validator';
import Detection from '../entities/detection.entity';

export class CicAiCameraAlertLicensePlateDto {
  @ApiProperty({
    description: 'License Plate',
    example: 'B123456',
  })
  @IsNotEmpty()
  @IsString()
  licensePlateNumber: string;

  @ApiProperty({
    description: 'Push Time',
    example: '2025-01-01T19:00:02+08:00',
  })
  @IsNotEmpty()
  @IsDate()
  @Transform(({ value }) => new Date(value as string))
  pushTime: Date;

  @ApiProperty({
    description: 'Car Type',
    example: 1,
  })
  @IsNotEmpty()
  @IsNumber()
  carType: number;

  toObject(): object {
    return {
      license_plate: this.licensePlateNumber,
      updated_at: this.pushTime,
      // car_type: this.carType, // not exists in the database
    };
  }

  static fromEntity(entity: Detection): CicAiCameraAlertLicensePlateDto {
    return plainToInstance(CicAiCameraAlertLicensePlateDto, {
      licensePlateNumber: entity.license_plate,
      pushTime: new Date(entity.timestamp),
      // carType: entity.car_type, // not exists in the database
    });
  }
}
