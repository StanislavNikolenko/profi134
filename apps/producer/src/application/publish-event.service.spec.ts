import { Test, TestingModule } from '@nestjs/testing';
import {
  EVENT_PUBLISHER,
  IEventPublisher,
} from '../domain/ports/event-publisher.port';
import { PublishEventService } from './publish-event.service';

describe('PublishEventService', () => {
  let service: PublishEventService;
  let publisher: jest.Mocked<IEventPublisher>;

  beforeEach(async () => {
    publisher = {
      publish: jest.fn().mockResolvedValue(undefined),
      disconnect: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PublishEventService,
        { provide: EVENT_PUBLISHER, useValue: publisher },
      ],
    }).compile();

    service = module.get(PublishEventService);
  });

  it('publishes event with provided id', async () => {
    const dto = {
      eventId: 'fixed-id',
      type: 'test',
      payload: { message: 'hello' },
    };
    const result = await service.execute(dto);
    expect(result.eventId).toBe('fixed-id');
    expect(publisher.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'fixed-id',
        type: 'test',
        payload: dto.payload,
      }),
    );
  });

  it('generates UUID when eventId omitted', async () => {
    const dto = { type: 'test', payload: { message: 'x' } };
    const result = await service.execute(dto);
    expect(result.eventId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });
});
