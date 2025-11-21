import { ApiProperty } from '@nestjs/swagger';
import { plainToInstance, Transform } from 'class-transformer';
import {
  IsDate,
  IsNotEmpty,
  IsNumber,
  IsString,
  ValidateIf,
} from 'class-validator';

// {
//   "alertId": "40384093843",
//   "alertStatus": 2,
//   "pushTime": "2025-01-01T19:00:02+08:00",
//   "handleTime": "2025-01-01T19:00:02+08:00"
//   }
export class CicAiCameraAlertHandlingStatusDto {
  @ApiProperty({
    description: 'Alert ID',
    example: '40384093844',
  })
  @IsNotEmpty()
  @IsString()
  alertId: string;

  @ApiProperty({
    description: 'Push Time',
    example: '2025-01-01T19:00:02+08:00',
  })
  @IsNotEmpty()
  @IsDate()
  @Transform(({ value }) => new Date(value as string))
  pushTime: Date;

  @ApiProperty({
    description: 'Alert Status',
    example: 1,
  })
  @IsNotEmpty()
  @IsNumber()
  alertStatus: number;

  @ApiProperty({
    description: 'Handle Time',
    example: '2025-01-01T19:00:02+08:00',
  })
  @ValidateIf((o: CicAiCameraAlertHandlingStatusDto) => o.alertStatus === 2)
  @IsNotEmpty()
  @IsDate()
  @Transform(({ value }) => new Date(value as string))
  handleTime: Date;

  toObject(): object {
    return {
      alert_id: this.alertId,
      alert_status: this.alertStatus,
      push_time: this.pushTime,
      handle_time: this.handleTime,
    };
  }

  static fromEntity(entity: {
    alert_id: string;
    push_time: string;
    alert_status: number;
    handle_time: string;
  }): CicAiCameraAlertHandlingStatusDto {
    return plainToInstance(CicAiCameraAlertHandlingStatusDto, {
      alertId: entity.alert_id,
      pushTime: new Date(entity.push_time),
      alertStatus: entity.alert_status,
      handleTime: new Date(entity.handle_time),
    });
  }
}
