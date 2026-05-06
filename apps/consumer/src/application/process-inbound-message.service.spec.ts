import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import type { DomainEvent } from '@event-platform/common';
import {
  TELEGRAM_NOTIFIER,
  ITelegramNotifier,
} from '../domain/ports/telegram-notifier.port';
import { ProcessInboundMessageService } from './process-inbound-message.service';
import { ProcessedEventStore } from './processed-event.store';

describe('ProcessInboundMessageService', () => {
  let service: ProcessInboundMessageService;
  let notifier: jest.Mocked<ITelegramNotifier>;
  let store: ProcessedEventStore;

  const event: DomainEvent = {
    eventId: 'e1',
    type: 'order.paid',
    payload: { message: 'done' },
    createdAt: new Date().toISOString(),
  };

  beforeEach(async () => {
    notifier = { notify: jest.fn().mockResolvedValue(undefined) };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProcessedEventStore,
        ProcessInboundMessageService,
        { provide: TELEGRAM_NOTIFIER, useValue: notifier },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((k: string) =>
              k === 'CONSUMER_MAX_RETRIES' ? 3 : undefined,
            ),
          },
        },
      ],
    }).compile();

    service = module.get(ProcessInboundMessageService);
    store = module.get(ProcessedEventStore);
  });

  it('acks duplicate without calling telegram', async () => {
    store.add(event.eventId);
    const out = await service.handleParsedEvent(event);
    expect(out).toBe('ack');
    expect(notifier.notify).not.toHaveBeenCalled();
  });

  it('acks after successful notify', async () => {
    const out = await service.handleParsedEvent(event);
    expect(out).toBe('ack');
    expect(notifier.notify).toHaveBeenCalledWith(event);
  });

  it('returns republish on telegram failure', async () => {
    notifier.notify.mockRejectedValueOnce(new Error('network'));
    const out = await service.handleParsedEvent(event);
    expect(out).toBe('republish');
  });
});
