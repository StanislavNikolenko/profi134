export interface DomainEventPayload {
  title?: string;
  message: string;
  metadata?: Record<string, unknown>;
}

export interface DomainEvent {
  /** Idempotency key — same event must not be applied twice */
  eventId: string;
  type: string;
  payload: DomainEventPayload;
  createdAt: string;
}
