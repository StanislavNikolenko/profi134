import type { DomainEvent } from '@event-platform/common';

export const EVENT_PUBLISHER = Symbol('EVENT_PUBLISHER');

export interface IEventPublisher {
  publish(event: DomainEvent): Promise<void>;
  disconnect(): Promise<void>;
}
