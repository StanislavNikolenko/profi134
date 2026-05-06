import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ProcessInboundMessageService } from './application/process-inbound-message.service';
import { ProcessedEventStore } from './application/processed-event.store';
import { TELEGRAM_NOTIFIER } from './domain/ports/telegram-notifier.port';
import { HttpTelegramNotifier } from './infrastructure/http-telegram.notifier';
import { RabbitMqConsumerService } from './infrastructure/rabbitmq-consumer.service';
import { HealthController } from './presentation/health.controller';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true })],
  controllers: [HealthController],
  providers: [
    ProcessedEventStore,
    ProcessInboundMessageService,
    { provide: TELEGRAM_NOTIFIER, useClass: HttpTelegramNotifier },
    RabbitMqConsumerService,
  ],
})
export class ConsumerModule {}
