import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CreateEventDto } from '@event-platform/common';
import type { DomainEvent } from '@event-platform/common';
import { PublishEventService } from '../application/publish-event.service';

@ApiTags('events')
@Controller('events')
export class EventsController {
  constructor(private readonly publishEvent: PublishEventService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Publish domain event to RabbitMQ (publisher confirms)',
  })
  @ApiCreatedResponse({ description: 'Event accepted and confirmed by broker' })
  async create(@Body() dto: CreateEventDto): Promise<DomainEvent> {
    return this.publishEvent.execute(dto);
  }
}
