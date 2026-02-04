# Configuration

## Overview

Reference for database, message queue, ClickHouse, and API configuration. Use when debugging or extending infrastructure.

## Database (MySQL)

- MySQL 8.0+
- Connection pooling (e.g. max 10)
- `synchronize: false` — use migrations, not auto-sync
- `autoLoadModels: true` — models auto-discovered

## RabbitMQ

- Queue prefix: `RABBITMQ_QUEUE_PREFIX` (e.g. 'local', 'dev', 'prod')
- Retry: e.g. max 100,000 attempts, 2s delay
- Prefetch: e.g. 10 messages per consumer
- Queues durable by default

## ClickHouse

- Analytics and event storage
- HTTP interface (e.g. port 8123)
- Connection timeout: e.g. 30s
- Max connections: e.g. 10

## API

- Base URL: `http://localhost:8383/api/v1.0.0`
- Swagger: `http://localhost:8383/api-docs` (development only)
- Health: `http://localhost:8383/api/health`
