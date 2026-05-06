import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { DomainEvent } from '@event-platform/common';
import type { ChannelModel, ConfirmChannel } from 'amqplib';
import * as amqp from 'amqplib';
import { IEventPublisher } from '../../domain/ports/event-publisher.port';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

@Injectable()
export class RabbitMqEventPublisher
  implements IEventPublisher, OnModuleDestroy
{
  private readonly logger = new Logger(RabbitMqEventPublisher.name);
  private connection: ChannelModel | null = null;
  private channel: ConfirmChannel | null = null;

  constructor(private readonly config: ConfigService) {}

  async onModuleDestroy(): Promise<void> {
    await this.disconnect();
  }

  async disconnect(): Promise<void> {
    try {
      await this.channel?.close();
    } catch {
      /* ignore */
    }
    this.channel = null;
    try {
      await this.connection?.close();
    } catch {
      /* ignore */
    }
    this.connection = null;
  }

  async publish(event: DomainEvent): Promise<void> {
    const exchange = this.config.getOrThrow<string>('RABBITMQ_EXCHANGE');
    const routingKey = this.config.getOrThrow<string>('RABBITMQ_ROUTING_KEY');
    const body = Buffer.from(JSON.stringify(event), 'utf8');
    const attempts = this.config.get<number>('RABBITMQ_PUBLISH_RETRIES') ?? 3;
    const baseDelayMs =
      this.config.get<number>('RABBITMQ_PUBLISH_RETRY_BASE_MS') ?? 200;
    let lastError: unknown;

    for (let i = 1; i <= attempts; i++) {
      try {
        const ch = await this.ensureChannel();
        await new Promise<void>((resolve, reject) => {
          ch.publish(
            exchange,
            routingKey,
            body,
            { persistent: true, contentType: 'application/json' },
            (err) => {
              if (err) reject(err);
              else resolve();
            },
          );
        });
        await ch.waitForConfirms();
        this.logger.log(`Published event ${event.eventId} type=${event.type}`);
        return;
      } catch (e) {
        lastError = e;
        const delay = Math.min(baseDelayMs * 2 ** (i - 1), 5_000);
        this.logger.warn(
          `RabbitMQ publish failed for ${event.eventId} (attempt ${i}/${attempts}): ${(e as Error).message}`,
        );
        await this.disconnect();
        if (i < attempts) await sleep(delay);
      }
    }

    throw lastError instanceof Error ? lastError : new Error(String(lastError));
  }

  private async ensureChannel(): Promise<ConfirmChannel> {
    if (this.channel) return this.channel;
    const url = this.config.getOrThrow<string>('RABBITMQ_URL');
    const exchange = this.config.getOrThrow<string>('RABBITMQ_EXCHANGE');
    const exchangeType =
      this.config.get<string>('RABBITMQ_EXCHANGE_TYPE') ?? 'topic';

    this.connection = await this.connectWithRetries(url);
    const ch = await this.connection.createConfirmChannel();
    await ch.assertExchange(exchange, exchangeType, { durable: true });
    this.channel = ch;
    return ch;
  }

  private async connectWithRetries(url: string): Promise<ChannelModel> {
    const attempts = this.config.get<number>('RABBITMQ_CONNECT_RETRIES') ?? 5;
    const baseDelayMs =
      this.config.get<number>('RABBITMQ_CONNECT_RETRY_BASE_MS') ?? 500;
    let lastError: unknown;

    for (let i = 1; i <= attempts; i++) {
      try {
        return await amqp.connect(url);
      } catch (e) {
        lastError = e;
        const delay = Math.min(baseDelayMs * 2 ** (i - 1), 10_000);
        this.logger.warn(
          `RabbitMQ connect failed (attempt ${i}/${attempts}): ${(e as Error).message}; retry in ${delay}ms`,
        );
        if (i < attempts) await sleep(delay);
      }
    }
    throw lastError instanceof Error ? lastError : new Error(String(lastError));
  }
}
