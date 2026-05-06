import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NotificationsModule } from './presentation/notifications.module';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), NotificationsModule],
})
export class TelegramModule {}
