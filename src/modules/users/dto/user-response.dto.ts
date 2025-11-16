import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

/**
 * User Response DTO - Only exposes allowed fields
 * Fields exposed: id, name, email, isActive
 * Fields excluded: phone, createdAt, updatedAt, deletedAt
 */
@Exclude()
export class UserResponseDto {
  @ApiProperty({
    description: 'User ID (UUID v7)',
    example: '01234567-89ab-7def-0123-456789abcdef',
  })
  @Expose()
  id: string;

  @ApiProperty({ description: 'User full name', example: 'John Doe' })
  @Expose()
  name: string;

  @ApiProperty({
    description: 'User email address',
    example: 'john.doe@example.com',
  })
  @Expose()
  email: string;

  @ApiProperty({ description: 'User active status', example: true })
  @Expose()
  isActive: boolean;

  // Excluded fields - not exposed in API response
  @Exclude()
  phone: string;

  @Exclude()
  createdAt: Date;

  @Exclude()
  updatedAt: Date;

  @Exclude()
  deletedAt: Date;
}
