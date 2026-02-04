# Viact CIC Service

NestJS microservice integrating with CIC APIs and managing IoT devices (smart watches, smart locks, AI cameras, smart gates, gas sensors). Sequelize/MySQL, RabbitMQ, ClickHouse, Redis.

## Quick Reference

- **Package manager:** pnpm
- **Dev:** `pnpm dev` | **Build:** `pnpm build` | **Test:** `pnpm test` | **Lint:** `pnpm lint` | **Format:** `pnpm format`
- **Env:** `.env.development`, `.env.uat`, `.env.production`; set `NODE_ENV` (default `development`).

**Critical:** Do not import global modules (ConfigModule, MessageQueueModule, CommonModule, ClickHouseModule) in feature modules. They are `@Global()` and registered once in AppModule; re-importing creates duplicate connections and leaks.

## Detailed Instructions

- [Architecture](.claude/architecture.md) — Modules, global modules, strategy pattern, DB layer, controllers, MQ, API format, security, external services
- [Development patterns](.claude/development-patterns.md) — New feature modules, Sequelize, DTOs, relationships, performance
- [Configuration](.claude/configuration.md) — Database, RabbitMQ, ClickHouse, API
- [Testing](.claude/testing.md) — Service tests, mocking
- [Git workflow](.claude/git-workflow.md) — Conventional commits, Husky
- [Troubleshooting](.claude/troubleshooting.md) — Common issues and fixes

## Resources

- NestJS/Sequelize skill: `.claude/skills/nestjs-sequelize/SKILL.md`
- Example modules: `src/modules/permit/`, `src/modules/device/`
