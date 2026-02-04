# Architecture Guidelines

## Overview

Viact CIC Service uses NestJS with feature-based modules, Sequelize for MySQL, RabbitMQ for messaging, and ClickHouse for analytics. Use these patterns when adding or changing modules, controllers, and integrations.

## Module System

### Feature Modules

Each feature is self-contained under `src/modules/<feature-name>/` with its own controllers, services, DTOs, and models.

**Active feature modules:**

- `SmartWatchesModule`, `AiMonitoringModule` (ai-camera), `SmartLocksModule`, `SmartGateModule`, `GasSensorsModule`, `PermitModule`, `DeviceModule`, `GeneralModule`, `AuthModule`, `MCPModule`

### Global Modules (Critical)

These are `@Global()` and registered in AppModule. **Never import them in feature modules.**

| Module | Access | Notes |
|--------|--------|--------|
| **ConfigModule** | `constructor(private configService: ConfigService)` | Env config |
| **MessageQueueModule** | `@Inject('IMessageQueueService') private messageQueueService: IMessageQueueService` | Import once in AppModule with `.forRoot()`; pub/sub for async events |
| **CommonModule** | `constructor(private cmpOAuthService: CmpOAuthService)` etc. | CmpOAuthService, DotAiService, TransformerService, PaginationService |
| **ClickHouseModule** | `constructor(private clickhouseService: ClickHouseService)` | Import once in AppModule with `.forRoot()` |

Importing global modules in feature modules leads to duplicate instances, extra RabbitMQ connections, wrong subscriber counts, and memory/performance issues.

## Service Architecture

### Strategy Pattern (Device Management)

`DeviceService` delegates to device-specific fetchers via a strategy map:

```typescript
this.fetcherMap = {
  [CicDeviceCategory.AI_MONITORING]: aiMonitoringFetcher,
  [CicDeviceCategory.SMART_GATE]: smartGateFetcher,
  [CicDeviceCategory.LOCK_KEY]: smartLockFetcher,
  // ...
};
```

Each device type has a `*PullService` implementing `DeviceFetchService`. Add new device types by adding a fetcher; avoid changing core logic.

## Database Layer

- **Sequelize** with sequelize-typescript: decorators `@Table`, `@Column`, `@PrimaryKey`, `@ForeignKey`, etc.
- Services inject models via `@InjectModel(ModelName)`; no separate repository layer.

### Model Pattern: `declare`

```typescript
export class Entity extends Model<Entity> {
  @Column
  declare name: string;  // MUST use 'declare'
}
```

Without `declare`, TypeScript class fields shadow Sequelize getters/setters and cause runtime problems.

## Controller Patterns

1. **Basic controller** — Simple CRUD.
2. **BaseController** (preferred) — Automatic DTO transformation:

```typescript
export class DeviceController extends BaseController {
  constructor(
    private readonly deviceService: DeviceService,
    transformerService: TransformerService,
  ) {
    super(transformerService);
  }

  async getDevices(@Query() query: QueryDto) {
    const result = await this.deviceService.getDevices(query);
    return this.transformPaginationResponse(DeviceDto, result);
  }
}
```

## Message Queue Integration

Services that consume queues implement `OnModuleInit`:

```typescript
export class PermitService implements OnModuleInit {
  async onModuleInit(): Promise<void> {
    const queueName = this.messageQueueService.getQueueName('cic.permit.permits.push');
    await this.messageQueueService.subscribe(
      { queue: queueName },
      async (message) => await this.handleMessage(message),
    );
  }
}
```

**Queue naming:** `{prefix}.{domain}.{entity}.{action}` (prefix from `RABBITMQ_QUEUE_PREFIX`). Example: `local.cic.permit.permits.push`.

## API Response Format (CIC)

All responses follow the CIC API spec.

**Success:** `{ "code": 10000, "msg": "success", "data": { ... } }`

**Pagination:** `data` contains `list`, `totalCount`, `pageSize`, `pageNum`.

**Error:** `{ "code": <code>, "msg": "Error message" }`

**Codes:** `10000` Success | `40000` Bad Request | `40100` Unauthorized | `40300` Forbidden | `40400` Not Found | `42900` Too Many Requests | `50000` Internal Server Error

## Security Layers

1. **Helmet** — HTTP security headers
2. **CORS** — `CORS_ORIGIN`
3. **Rate limiting** — Throttler with proxy support (X-Forwarded-For); default 100 req/60s per IP; `RATE_LIMIT_TTL`, `RATE_LIMIT_MAX`; health excluded via `@SkipThrottle()`
4. **Input validation** — DTOs with class-validator
5. **Request size** — JSON/URL-encoded limits (e.g. 1mb), configurable

## External Services

- **CMP OAuth:** `CmpOAuthService` — token management, CMP API auth, caching
- **UMS:** User sync via `umsConfig`
- **Dot.AI:** `DotAiService` for AI/monitoring APIs
