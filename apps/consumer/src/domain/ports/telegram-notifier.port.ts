import type { DomainEvent } from '@event-platform/common';

export const TELEGRAM_NOTIFIER = Symbol('TELEGRAM_NOTIFIER');

export interface ITelegramNotifier {
  notify(event: DomainEvent): Promise<void>;
}
