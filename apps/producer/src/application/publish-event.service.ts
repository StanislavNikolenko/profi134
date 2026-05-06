import { Inject, Injectable } from '@nestjs/common';
import type { CreateEventDto, DomainEvent } from '@event-platform/common';
import { v4 as uuidv4 } from 'uuid';
import {
  EVENT_PUBLISHER,
  type IEventPublisher,
} from '../domain/ports/event-publisher.port';

@Injectable()
export class PublishEventService {
  constructor(
    @Inject(EVENT_PUBLISHER) private readonly publisher: IEventPublisher,
  ) {}

  async execute(dto: CreateEventDto): Promise<DomainEvent> {
    const event: DomainEvent = {
      eventId: dto.eventId ?? uuidv4(),
      type: dto.type,
      payload: dto.payload,
      createdAt: new Date().toISOString(),
    };
    await this.publisher.publish(event);
    return event;
  }
}
