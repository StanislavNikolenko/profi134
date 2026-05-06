import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiBody,
  ApiNoContentResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { TelegramNotificationDto } from '@event-platform/common';
import { SendNotificationService } from '../application/send-notification.service';

@ApiTags('notifications')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly sendNotification: SendNotificationService) {}

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Send notification to Telegram (used by consumer service)',
  })
  @ApiBody({ type: TelegramNotificationDto })
  @ApiNoContentResponse({ description: 'Message accepted by Telegram' })
  async notify(@Body() dto: TelegramNotificationDto): Promise<void> {
    await this.sendNotification.execute(dto);
  }
}
