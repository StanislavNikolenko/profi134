import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ConsumeMessage } from 'amqplib';
import * as amqp from 'amqplib';
import type { Channel, ChannelModel } from 'amqplib';
import { ProcessInboundMessageService } from '../application/process-inbound-message.service';

const RETRY_HEADER = 'x-retry-count';

@Injectable()
export class RabbitMqConsumerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RabbitMqConsumerService.name);
  private connection: ChannelModel | null = null;
  private channel: Channel | null = null;
  private consumerTag: string | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly processor: ProcessInboundMessageService,
  ) {}

  async onModuleInit(): Promise<void> {
    const url = this.config.getOrThrow<string>('RABBITMQ_URL');
    const exchange = this.config.getOrThrow<string>('RABBITMQ_EXCHANGE');
    const exchangeType =
      this.config.get<string>('RABBITMQ_EXCHANGE_TYPE') ?? 'topic';
    const queue = this.config.getOrThrow<string>('RABBITMQ_QUEUE');
    const routingKey = this.config.getOrThrow<string>('RABBITMQ_ROUTING_KEY');
    const prefetch = this.config.get<number>('RABBITMQ_CONSUMER_PREFETCH') ?? 1;

    this.connection = await amqp.connect(url);
    this.channel = await this.connection.createChannel();
    const ch = this.channel;

    await ch.assertExchange(exchange, exchangeType, { durable: true });

    const dlq = `${queue}.dlq`;
    await ch.assertQueue(dlq, { durable: true });

    await ch.assertQueue(queue, {
      durable: true,
      arguments: {
        'x-dead-letter-exchange': '',
        'x-dead-letter-routing-key': dlq,
      },
    });
    await ch.bindQueue(queue, exchange, routingKey);
    await ch.prefetch(prefetch);

    const { consumerTag } = await ch.consume(
      queue,
      async (msg) => {
        if (!msg) return;
        await this.onMessage(ch, exchange, routingKey, msg);
      },
      { noAck: false },
    );
    this.consumerTag = consumerTag;
    this.logger.log(`Consuming queue=${queue} binding=${routingKey}`);
  }

  private async onMessage(
    ch: Channel,
    exchange: string,
    routingKey: string,
    msg: ConsumeMessage,
  ): Promise<void> {
    try {
      const event = this.processor.parse(msg.content);
      const outcome = await this.processor.handleParsedEvent(event);

      if (outcome === 'ack') {
        ch.ack(msg);
        return;
      }

      const current = Number(msg.properties.headers?.[RETRY_HEADER] ?? 0);
      const next = current + 1;
      if (next >= this.processor.maxRetries) {
        this.logger.error(
          `Max retries exceeded for ${event.eventId} — routing to DLQ`,
        );
        ch.nack(msg, false, false);
        return;
      }

      ch.publish(exchange, routingKey, msg.content, {
        persistent: true,
        contentType: 'application/json',
        headers: { ...msg.properties.headers, [RETRY_HEADER]: next },
      });
      ch.ack(msg);
      this.logger.warn(
        `Requeued ${event.eventId} retry ${next}/${this.processor.maxRetries}`,
      );
    } catch (err) {
      this.logger.error(`Malformed message: ${(err as Error).message}`);
      ch.nack(msg, false, false);
    }
  }

  async onModuleDestroy(): Promise<void> {
    try {
      if (this.channel && this.consumerTag) {
        await this.channel.cancel(this.consumerTag);
      }
    } catch {
      /* ignore */
    }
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
}
