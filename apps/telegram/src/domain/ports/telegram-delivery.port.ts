import type { TelegramNotificationDto } from '@event-platform/common';

export const TELEGRAM_DELIVERY = Symbol('TELEGRAM_DELIVERY');

export interface ITelegramDelivery {
  send(dto: TelegramNotificationDto): Promise<void>;
}
