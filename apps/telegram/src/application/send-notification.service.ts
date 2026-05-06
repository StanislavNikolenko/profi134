import { Inject, Injectable } from '@nestjs/common';
import type { TelegramNotificationDto } from '@event-platform/common';
import {
  TELEGRAM_DELIVERY,
  type ITelegramDelivery,
} from '../domain/ports/telegram-delivery.port';

@Injectable()
export class SendNotificationService {
  constructor(
    @Inject(TELEGRAM_DELIVERY) private readonly delivery: ITelegramDelivery,
  ) {}

  async execute(dto: TelegramNotificationDto): Promise<void> {
    await this.delivery.send(dto);
  }
}
