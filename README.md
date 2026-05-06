# Event Platform (NestJS + RabbitMQ + Telegram)

This is a **NestJS** monorepo with three microservices and a shared `libs/common` library.  
Messaging is handled through **RabbitMQ**, and notifications are sent to **Telegram** via a dedicated HTTP service and the Bot API.

## Architecture

```mermaid
flowchart LR
  Client[HTTP client]
  Producer[Producer :3001]
  RMQ[(RabbitMQ)]
  Consumer[Consumer :3002]
  TG[Telegram service :3003]
  API[api.telegram.org]

  Client -->|POST /events JSON| Producer
  Producer -->|publish confirms| RMQ
  RMQ -->|manual ack| Consumer
  Consumer -->|POST /notifications| TG
  TG --> API
```

| Service | Role |
|-----------|------|
| **producer** | REST `POST /events`: receives an event with `eventId` (UUID, optional - generated if missing), publishes JSON to the queue, uses **publisher confirms** and **broker connection retries**. |
| **consumer** | Queue subscriber: **manual ack** after success, **idempotency** by `eventId` (in-memory; replace with Redis for production), on Telegram failure does **re-publish with `x-retry-count` header**, and after retry limit does **nack -> DLQ** `notifications.dlq`. |
| **telegram** | `POST /notifications`: builds an HTML message and calls the Bot API `sendMessage` endpoint. |

The project follows **SOLID / clean architecture** principles: ports (`IEventPublisher`, `ITelegramNotifier`, `ITelegramDelivery`), implementations in `infrastructure`, use cases in `application`, and HTTP layer in `presentation`.

## Requirements

- Node.js 20+
- npm
- Docker / Docker Compose (for containers)

## Environment Variables

Copy `.env.example` to `.env`, then set your bot token and chat id ([BotFather](https://t.me/BotFather); chat id can be obtained from [@userinfobot](https://t.me/userinfobot) or from your channel).

Main variables:

- `RABBITMQ_URL`, `RABBITMQ_EXCHANGE`, `RABBITMQ_EXCHANGE_TYPE`, `RABBITMQ_ROUTING_KEY`, `RABBITMQ_QUEUE` must match between producer and consumer.
- `RABBITMQ_CONNECT_RETRIES`, `RABBITMQ_CONNECT_RETRY_BASE_MS` configure producer reconnect attempts to RabbitMQ.
- `RABBITMQ_CONSUMER_PREFETCH` controls consumer prefetch (parallel in-flight messages per consumer channel).
- `CONSUMER_MAX_RETRIES` controls how many processing retries are allowed before routing to DLQ.
- `TELEGRAM_HTTP_TIMEOUT_MS` controls the HTTP timeout used by consumer when calling telegram service.
- `TELEGRAM_SERVICE_URL` is the Telegram service URL for consumer (in Docker: `http://telegram:3003`).
- `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` are required only for the telegram service.

## Run with Docker Compose

```bash
cp .env.example .env
# set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID

docker compose up --build
```

Services:

- Producer API: http://localhost:3001/api — Swagger  
- Consumer health: http://localhost:3002/health  
- Telegram API: http://localhost:3003/api — Swagger  
- RabbitMQ Management: http://localhost:15672 (guest / guest)

Example event request:

```bash
curl -s -X POST http://localhost:3001/events \
  -H 'Content-Type: application/json' \
  -d '{"type":"order.paid","payload":{"title":"Order","message":"Order #42 has been paid","metadata":{"id":42}}}'
```

## Local Run (Without Docker)

1. Start RabbitMQ locally or via `docker compose up rabbitmq -d`.
2. In three terminals, from the repository root:

```bash
export RABBITMQ_URL=amqp://guest:guest@localhost:5672
export RABBITMQ_EXCHANGE=domain.events
export RABBITMQ_EXCHANGE_TYPE=topic
export RABBITMQ_ROUTING_KEY=domain.event.notification
export RABBITMQ_QUEUE=notifications
```

**Terminal 1 - telegram** (bot token and chat id are required):

```bash
export PORT=3003
export TELEGRAM_BOT_TOKEN=...
export TELEGRAM_CHAT_ID=...
npm run start:telegram
```

**Terminal 2 - consumer:**

```bash
export PORT=3002
export TELEGRAM_SERVICE_URL=http://localhost:3003
npm run start:consumer
```

**Terminal 3 - producer:**

```bash
export PORT=3001
npm run start:producer
```

## Build

```bash
npm run build
# or separately: npm run build:producer && npm run build:consumer && npm run build:telegram
```

Production start after build:

```bash
node dist/apps/producer/apps/producer/src/main.js
node dist/apps/consumer/apps/consumer/src/main.js
node dist/apps/telegram/apps/telegram/src/main.js
```

(or use `start:prod:*` scripts from `package.json`).

## Tests

```bash
npm test              # unit tests (Jest)
npm run test:e2e      # e2e: producer, telegram, consumer health
```

## Directory Structure

- `apps/producer` - publish events to RabbitMQ  
- `apps/consumer` - consume queue messages and call telegram service  
- `apps/telegram` - Bot API integration  
- `libs/common` - shared DTOs and `DomainEvent` type  
- `docker/` - Dockerfiles for each application  
- `docker-compose.yml` - RabbitMQ + three services  
