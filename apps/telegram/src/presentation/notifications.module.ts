import { Module } from '@nestjs/common';
import { TELEGRAM_DELIVERY } from '../domain/ports/telegram-delivery.port';
import { TelegramBotDelivery } from '../infrastructure/telegram-bot.delivery';
import { SendNotificationService } from '../application/send-notification.service';
import { NotificationsController } from './notifications.controller';

@Module({
  controllers: [NotificationsController],
  providers: [
    SendNotificationService,
    { provide: TELEGRAM_DELIVERY, useClass: TelegramBotDelivery },
  ],
})
export class NotificationsModule {}
