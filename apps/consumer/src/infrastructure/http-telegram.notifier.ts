import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  DomainEvent,
  TelegramNotificationDto,
} from '@event-platform/common';
import axios from 'axios';
import { ITelegramNotifier } from '../domain/ports/telegram-notifier.port';

@Injectable()
export class HttpTelegramNotifier implements ITelegramNotifier {
  private readonly logger = new Logger(HttpTelegramNotifier.name);

  constructor(private readonly config: ConfigService) {}

  async notify(event: DomainEvent): Promise<void> {
    const baseUrl = this.config
      .getOrThrow<string>('TELEGRAM_SERVICE_URL')
      .replace(/\/$/, '');
    const body: TelegramNotificationDto = {
      eventId: event.eventId,
      type: event.type,
      title: event.payload.title,
      message: event.payload.message,
      metadata: event.payload.metadata,
    };
    const url = `${baseUrl}/notifications`;
    await axios.post(url, body, {
      timeout: this.config.get<number>('TELEGRAM_HTTP_TIMEOUT_MS') ?? 15_000,
    });
    this.logger.debug(`Telegram service notified for ${event.eventId}`);
  }
}
