import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { DomainEvent } from '@event-platform/common';
import {
  TELEGRAM_NOTIFIER,
  type ITelegramNotifier,
} from '../domain/ports/telegram-notifier.port';
import { ProcessedEventStore } from './processed-event.store';

function isDomainEvent(value: unknown): value is DomainEvent {
  if (!value || typeof value !== 'object') return false;
  const o = value as Record<string, unknown>;
  return (
    typeof o.eventId === 'string' &&
    typeof o.type === 'string' &&
    typeof o.payload === 'object' &&
    o.payload !== null
  );
}

@Injectable()
export class ProcessInboundMessageService {
  private readonly logger = new Logger(ProcessInboundMessageService.name);

  constructor(
    private readonly store: ProcessedEventStore,
    @Inject(TELEGRAM_NOTIFIER) private readonly telegram: ITelegramNotifier,
    private readonly config: ConfigService,
  ) {}

  /** @returns true if message should be acked (success or duplicate), false if republished for retry */
  async handleParsedEvent(
    event: DomainEvent,
  ): Promise<'ack' | 'republish' | 'reject'> {
    if (this.store.has(event.eventId)) {
      this.logger.log(`Duplicate event ${event.eventId} — idempotent ack`);
      return 'ack';
    }

    try {
      await this.telegram.notify(event);
      this.store.add(event.eventId);
      this.logger.log(`Processed event ${event.eventId} type=${event.type}`);
      return 'ack';
    } catch (err) {
      this.logger.error(
        `Failed event ${event.eventId}: ${(err as Error).message}`,
      );
      return 'republish';
    }
  }

  parse(content: Buffer): DomainEvent {
    const raw = JSON.parse(content.toString('utf8')) as unknown;
    if (!isDomainEvent(raw)) {
      throw new Error('Invalid domain event JSON shape');
    }
    return raw;
  }

  get maxRetries(): number {
    return this.config.get<number>('CONSUMER_MAX_RETRIES') ?? 5;
  }
}
