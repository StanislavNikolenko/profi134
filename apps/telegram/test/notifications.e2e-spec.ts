import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { TELEGRAM_DELIVERY } from '../src/domain/ports/telegram-delivery.port';
import { TelegramModule } from '../src/telegram.module';

describe('Telegram /notifications (e2e)', () => {
  let app: INestApplication;
  const send = jest.fn().mockResolvedValue(undefined);

  beforeEach(async () => {
    send.mockClear();
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [TelegramModule],
    })
      .overrideProvider(TELEGRAM_DELIVERY)
      .useValue({ send })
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

  it('POST /notifications returns 204', async () => {
    await request(app.getHttpServer())
      .post('/notifications')
      .send({
        eventId: 'id-1',
        type: 'test',
        message: 'Hello from test',
      })
      .expect(204);

    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'id-1',
        type: 'test',
        message: 'Hello from test',
      }),
    );
  });
});
