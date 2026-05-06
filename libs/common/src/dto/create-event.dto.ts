import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDefined,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class EventPayloadDto {
  @ApiPropertyOptional({ example: 'Order paid' })
  @IsOptional()
  @IsString()
  @MaxLength(256)
  title?: string;

  @ApiProperty({ example: 'Payment #123 completed' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  message!: string;

  @ApiPropertyOptional({ example: { orderId: '123' } })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class CreateEventDto {
  @ApiPropertyOptional({
    description: 'UUID for idempotency; generated if omitted',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsString()
  eventId?: string;

  @ApiProperty({ example: 'order.paid' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  type!: string;

  @ApiProperty({ type: EventPayloadDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => EventPayloadDto)
  payload!: EventPayloadDto;
}
