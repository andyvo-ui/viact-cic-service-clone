import { ApiProperty } from '@nestjs/swagger';
import { plainToInstance, Transform } from 'class-transformer';
import { IsDate, IsNotEmpty, IsString } from 'class-validator';
import Detection from '../entities/detection.entity';

export class CicAiCameraAlertVideoDto {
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
    description: 'Video URL',
    example: 'https://xxxx.mp4',
  })
  @IsNotEmpty()
  @IsString()
  videoUrl: string;

  toObject(): object {
    return {
      id: this.alertId,
      updated_at: this.pushTime,
      video_url: this.videoUrl,
    };
  }

  static fromEntity(entity: Detection): CicAiCameraAlertVideoDto {
    return plainToInstance(CicAiCameraAlertVideoDto, {
      alertId: entity.id,
      pushTime: new Date(entity.timestamp),
      videoUrl: entity.video_url,
    });
  }
}
