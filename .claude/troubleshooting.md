# Troubleshooting

## Overview

Common issues and fixes when working on Viact CIC Service.

## "Model is declaring public class fields" warning

**Cause:** Sequelize model properties shadow getters/setters.

**Fix:** Add `declare` to all model properties (e.g. `declare name: string;`).

## Multiple RabbitMQ connections

**Cause:** MessageQueueModule imported in feature modules.

**Fix:** Remove MessageQueueModule from feature module imports; it is global and registered once in AppModule with `.forRoot()`.

## DTO transformation not working

**Cause:** Response DTOs missing `@Expose()`.

**Fix:** Add `@Expose()` to every property that should appear in the response.

## Rate limiting behind proxy

**Handled:** `ThrottlerBehindProxyGuard` uses `X-Forwarded-For` for the client IP. No change needed unless you customize throttling.

## Database connection pool exhaustion

**Check:** Queries and transactions complete; use try/finally or explicit commit/rollback so connections are released.
