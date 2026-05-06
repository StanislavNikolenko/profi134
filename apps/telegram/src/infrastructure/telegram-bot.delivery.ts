import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { TelegramNotificationDto } from '@event-platform/common';
import axios from 'axios';
import { ITelegramDelivery } from '../domain/ports/telegram-delivery.port';

@Injectable()
export class TelegramBotDelivery implements ITelegramDelivery {
  private readonly logger = new Logger(TelegramBotDelivery.name);

  constructor(private readonly config: ConfigService) {}

  async send(dto: TelegramNotificationDto): Promise<void> {
    const token = this.config.getOrThrow<string>('TELEGRAM_BOT_TOKEN');
    const chatId = this.config.getOrThrow<string>('TELEGRAM_CHAT_ID');
    const url = `https://api.telegram.org/bot${token}/sendMessage`;

    const lines = [
      `<b>${this.escape(dto.type)}</b>`,
      dto.title ? `<i>${this.escape(dto.title)}</i>` : null,
      this.escape(dto.message),
      dto.metadata
        ? `<pre>${this.escape(JSON.stringify(dto.metadata, null, 2))}</pre>`
        : null,
      `<code>id: ${this.escape(dto.eventId)}</code>`,
    ].filter(Boolean);

    const text = lines.join('\n\n');

    const { data } = await axios.post<{ ok: boolean; description?: string }>(
      url,
      {
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      },
    );

    if (!data.ok) {
      throw new Error(data.description ?? 'Telegram API error');
    }
    this.logger.log(`Sent Telegram message for event ${dto.eventId}`);
  }

  private escape(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
}
