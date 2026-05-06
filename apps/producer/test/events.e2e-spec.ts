import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { EVENT_PUBLISHER } from '../src/domain/ports/event-publisher.port';
import { ProducerModule } from '../src/producer.module';

describe('Producer /events (e2e)', () => {
  let app: INestApplication;
  const publish = jest.fn().mockResolvedValue(undefined);

  beforeEach(async () => {
    publish.mockClear();
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [ProducerModule],
    })
      .overrideProvider(EVENT_PUBLISHER)
      .useValue({ publish, disconnect: jest.fn().mockResolvedValue(undefined) })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('POST /events returns 201 and forwards to publisher', async () => {
    const res = await request(app.getHttpServer())
      .post('/events')
      .send({ type: 'demo', payload: { message: 'hello' } })
      .expect(201);

    expect(res.body.eventId).toBeDefined();
    expect(res.body.type).toBe('demo');
    expect(publish).toHaveBeenCalledTimes(1);
  });

  it('POST /events validates body', async () => {
    await request(app.getHttpServer())
      .post('/events')
      .send({ type: 'x' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/events')
      .send({ type: 'ok', payload: { message: '' } })
      .expect(400);
  });
});
