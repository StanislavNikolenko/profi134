import { Injectable, Logger } from '@nestjs/common';

/** In-memory idempotency store (swap for Redis in production). */
@Injectable()
export class ProcessedEventStore {
  private readonly logger = new Logger(ProcessedEventStore.name);
  private readonly seen = new Map<string, number>();
  private readonly maxEntries = 50_000;
  private readonly ttlMs = 86_400_000;

  has(eventId: string): boolean {
    this.evictExpired();
    return this.seen.has(eventId);
  }

  add(eventId: string): void {
    this.evictExpired();
    if (this.seen.size >= this.maxEntries) {
      const firstKey = this.seen.keys().next().value as string | undefined;
      if (firstKey) this.seen.delete(firstKey);
    }
    this.seen.set(eventId, Date.now());
    this.logger.debug(`Marked event ${eventId} as processed`);
  }

  private evictExpired(): void {
    const now = Date.now();
    for (const [id, ts] of this.seen) {
      if (now - ts > this.ttlMs) this.seen.delete(id);
    }
  }
}
