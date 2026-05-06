import { Module } from '@nestjs/common';
import { EVENT_PUBLISHER } from '../domain/ports/event-publisher.port';
import { RabbitMqEventPublisher } from '../infrastructure/rabbitmq/rabbitmq-event.publisher';
import { PublishEventService } from '../application/publish-event.service';
import { EventsController } from './events.controller';

@Module({
  controllers: [EventsController],
  providers: [
    PublishEventService,
    { provide: EVENT_PUBLISHER, useClass: RabbitMqEventPublisher },
  ],
})
export class EventsModule {}
