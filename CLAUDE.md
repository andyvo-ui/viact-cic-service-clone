# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Viact CIC Service is a production-ready NestJS microservice that integrates with CIC (Construction Industry Council) APIs and manages various IoT devices (smart watches, smart locks, AI cameras, smart gates, gas sensors). Built with Sequelize ORM for MySQL, RabbitMQ for message queuing, and ClickHouse for analytics.

**Key Technologies:** NestJS 11, TypeScript 5.7, Sequelize, MySQL 8.0, RabbitMQ, ClickHouse, Redis

## Essential Commands

### Development
```bash
# Install dependencies (uses pnpm)
pnpm install

# Start development server with auto-reload
pnpm dev

# Start with debugging
pnpm start:debug

# Build for production
pnpm build

# Start production server
pnpm start:prod
```

### Testing
```bash
# Run all tests
pnpm test

# Run tests in watch mode
pnpm test:watch

# Run tests with coverage
pnpm test:cov

# Run single test file
pnpm test -- path/to/file.spec.ts

# Debug tests
pnpm test:debug
```

### Code Quality
```bash
# Lint code
pnpm lint

# Format code
pnpm format
```

### Environment Configuration
The application uses environment-specific files:
- `.env.development` - Development environment
- `.env.uat` - UAT environment
- `.env.production` - Production environment

Set `NODE_ENV` to switch environments (defaults to `development`).

## Architecture Overview

### Module System

The application follows a **modular architecture** with feature-based modules. Each module is self-contained with its own controllers, services, DTOs, and models.

**Active Feature Modules:**
- `SmartWatchesModule` - Smart watch device integration
- `AiMonitoringModule` (ai-camera) - AI monitoring camera integration
- `SmartLocksModule` - Smart lock device integration
- `SmartGateModule` - Smart gate device integration
- `GasSensorsModule` - Gas sensor monitoring
- `PermitModule` - E-Permit management with workflow
- `DeviceModule` - Unified device management with strategy pattern
- `GeneralModule` - Basic info and category APIs
- `AuthModule` - Authentication with CMP OAuth
- `MCPModule` - MCP (Master Control Panel) integration

**Global Modules (Critical):**

These modules are marked `@Global()` and available throughout the application. **Never import them in feature modules**:

1. **ConfigModule** - Environment configuration (registered in AppModule)
   - Access via: `constructor(private configService: ConfigService)`

2. **MessageQueueModule** - RabbitMQ wrapper
   - Access via: `@Inject('IMessageQueueService') private messageQueueService: IMessageQueueService`
   - **Only import once in AppModule with `.forRoot()`**
   - Provides message queue pub/sub functionality
   - Used for async event processing (permits, device events)

3. **CommonModule** - Shared services
   - Provides: `CmpOAuthService`, `DotAiService`, `TransformerService`, `PaginationService`
   - Access via: `constructor(private cmpOAuthService: CmpOAuthService)`

4. **ClickHouseModule** - ClickHouse database client
   - Access via: `constructor(private clickhouseService: ClickHouseService)`
   - **Only import once in AppModule with `.forRoot()`**

**Why this matters:** Importing global modules multiple times creates duplicate service instances, leading to:
- Multiple RabbitMQ connections instead of one shared connection
- Incorrect subscriber counting
- Memory leaks and performance degradation

### Service Architecture Pattern

The application uses a **Strategy Pattern** for device management:

```typescript
// DeviceService uses a strategy map to delegate to specific fetchers
this.fetcherMap = {
  [CicDeviceCategory.AI_MONITORING]: aiMonitoringFetcher,
  [CicDeviceCategory.SMART_GATE]: smartGateFetcher,
  [CicDeviceCategory.LOCK_KEY]: smartLockFetcher,
  // ...
};
```

Each device type has its own `*PullService` that implements `DeviceFetchService` interface. This allows adding new device types without modifying core logic.

### Database Layer

**Sequelize ORM with sequelize-typescript:**
- Models use decorators: `@Table`, `@Column`, `@PrimaryKey`, `@ForeignKey`, etc.
- Services inject models via `@InjectModel(ModelName)`
- No separate repository layer - services directly use Sequelize models

**Critical Model Pattern:**
```typescript
export class Entity extends Model<Entity> {
  @Column
  declare name: string;  // MUST use 'declare' keyword
}
```

**Why `declare`?** Without it, TypeScript creates class fields that shadow Sequelize's getters/setters, causing runtime issues.

### Controller Patterns

Two controller patterns are used:

1. **Basic Controller** - Simple CRUD operations
2. **BaseController Extension** (Preferred) - Automatic DTO transformation

```typescript
export class DeviceController extends BaseController {
  constructor(
    private readonly deviceService: DeviceService,
    transformerService: TransformerService,  // Required for BaseController
  ) {
    super(transformerService);
  }

  async getDevices(@Query() query: QueryDto) {
    const result = await this.deviceService.getDevices(query);
    // Automatically transforms entities to DTOs
    return this.transformPaginationResponse(DeviceDto, result);
  }
}
```

### Message Queue Integration

Services that need async processing implement `OnModuleInit`:

```typescript
export class PermitService implements OnModuleInit {
  async onModuleInit(): Promise<void> {
    const queueName = this.messageQueueService.getQueueName('cic.permit.permits.push');
    await this.messageQueueService.subscribe(
      { queue: queueName },
      async (message) => await this.handleMessage(message)
    );
  }
}
```

**Queue naming convention:** `{prefix}.{domain}.{entity}.{action}`
- Prefix comes from `RABBITMQ_QUEUE_PREFIX` env var
- Example: `local.cic.permit.permits.push`

### API Response Format

All responses follow CIC API specification:

**Success:**
```json
{
  "code": 10000,
  "msg": "success",
  "data": { ... }
}
```

**Pagination:**
```json
{
  "code": 10000,
  "msg": "success",
  "data": {
    "list": [...],
    "totalCount": 215,
    "pageSize": 10,
    "pageNum": 1
  }
}
```

**Error:**
```json
{
  "code": 40000,
  "msg": "Error message"
}
```

**Response codes:**
- `10000` - Success
- `40000` - Bad Request
- `40100` - Unauthorized
- `40300` - Forbidden
- `40400` - Not Found
- `42900` - Too Many Requests (Rate Limited)
- `50000` - Internal Server Error

### Security Layers

1. **Helmet** - HTTP security headers
2. **CORS** - Configured via `CORS_ORIGIN` env var
3. **Rate Limiting** - Throttler with proxy support (X-Forwarded-For)
   - Default: 100 requests per 60 seconds per IP
   - Configurable via `RATE_LIMIT_TTL` and `RATE_LIMIT_MAX`
   - Health check endpoint excluded with `@SkipThrottle()`
4. **Input Validation** - DTOs with class-validator
5. **Request Size Limits** - JSON (1mb), URL-encoded (1mb) - configurable

### External Service Integration

**CMP (Construction Management Platform) OAuth:**
- `CmpOAuthService` handles OAuth token management
- Used for authenticating with CMP APIs
- Token caching with expiration handling

**UMS (User Management System):**
- User data synchronization
- Configured via `umsConfig`

**Dot.AI:**
- AI service integration for monitoring
- `DotAiService` provides AI API access

## Common Development Patterns

### Creating a New Feature Module

1. Generate module structure in `src/modules/feature-name/`:
```
feature-name/
├── dto/
│   ├── create-feature.dto.ts
│   ├── update-feature.dto.ts
│   ├── query-feature.dto.ts
│   └── feature.dto.ts (response DTO)
├── models/
│   └── feature.model.ts
├── services/
│   └── feature.service.ts (if complex)
├── feature.controller.ts
├── feature.service.ts
└── feature.module.ts
```

2. Model setup with `declare`:
```typescript
@Table({ tableName: 'table_name', timestamps: true })
export class Feature extends Model<Feature> {
  @PrimaryKey
  @Column({ type: DataType.INTEGER, autoIncrement: true })
  declare id: number;

  @Column({ allowNull: false })
  declare name: string;
}
```

3. Service with model injection:
```typescript
@Injectable()
export class FeatureService {
  constructor(
    @InjectModel(Feature)
    private readonly featureModel: typeof Feature,
  ) {}

  async findAll(query: QueryDto) {
    return this.featureModel.findAndCountAll({
      limit: query.pageSize,
      offset: (query.pageNum - 1) * query.pageSize,
      raw: true,  // Performance: returns plain objects
      attributes: ['id', 'name'],  // Performance: select only needed columns
    });
  }
}
```

4. Module registration:
```typescript
@Module({
  imports: [
    SequelizeModule.forFeature([Feature]),
    // DO NOT import global modules
  ],
  controllers: [FeatureController],
  providers: [FeatureService],
  exports: [FeatureService],  // If used by other modules
})
export class FeatureModule {}
```

5. Register in AppModule:
```typescript
@Module({
  imports: [
    // ... existing imports
    FeatureModule,
  ],
})
export class AppModule {}
```

### Working with Relationships

**One-to-Many:**
```typescript
// Parent
@HasMany(() => ChildModel, { foreignKey: 'parent_id', sourceKey: 'id' })
declare children: ChildModel[];

// Child
@ForeignKey(() => ParentModel)
@Column
declare parent_id: number;

@BelongsTo(() => ParentModel, { foreignKey: 'parent_id', targetKey: 'id' })
declare parent: ParentModel;
```

**Eager Loading:**
```typescript
const result = await this.model.findByPk(id, {
  include: [
    { model: RelatedModel, as: 'relation' },
    {
      model: AnotherModel,
      as: 'items',
      where: { status: 'active' },
      required: false,  // LEFT JOIN
    },
  ],
});
```

### DTO Validation

**Query DTO with pagination:**
```typescript
export class QueryDto {
  @ApiPropertyOptional({ example: 1, minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageNum: number = 1;

  @ApiPropertyOptional({ example: 10, minimum: 1, maximum: 200 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)  // Prevents pagination DoS
  pageSize: number = 10;
}
```

**Conditional validation:**
```typescript
export class QueryWithSiteDto {
  @ValidateIf((o) => !o.cicSiteId)  // Required if cicSiteId not provided
  @IsString()
  siteId?: string;

  @ValidateIf((o) => !o.siteId)
  @Type(() => Number)
  @IsNumber()
  cicSiteId?: number;
}
```

### Common Sequelize Operations

```typescript
// Find by PK (fastest)
await this.model.findByPk(id);

// Find with conditions (use raw: true for performance)
await this.model.findOne({
  where: { code: 'ABC' },
  raw: true,
  attributes: ['id', 'name']  // Select only needed columns
});

// Pagination
const { rows, count } = await this.model.findAndCountAll({
  where: { status: 'active' },
  limit: query.pageSize,
  offset: (query.pageNum - 1) * query.pageSize,
  order: [['created_at', 'DESC']],
});

// Operators
import { Op } from 'sequelize';
where: { id: { [Op.in]: [1, 2, 3] } }
where: { age: { [Op.gte]: 18, [Op.lte]: 65 } }
where: { name: { [Op.like]: '%search%' } }
where: { created_at: { [Op.between]: [startDate, endDate] } }

// Transactions
const transaction = await this.model.sequelize.transaction();
try {
  await this.model.update(data, { where: { id }, transaction });
  await transaction.commit();
} catch (error) {
  await transaction.rollback();
  throw error;
}
```

## Important Configuration Notes

### Database Connection
- MySQL 8.0+ required
- Connection pooling enabled (max: 10 connections)
- `synchronize: false` - Use migrations, not auto-sync
- `autoLoadModels: true` - Models auto-discovered

### RabbitMQ Configuration
- Queue prefix: `RABBITMQ_QUEUE_PREFIX` (e.g., 'local', 'dev', 'prod')
- Retry configuration: Max 100,000 attempts with 2s delay
- Prefetch: 10 messages per consumer
- Queues are durable by default

### ClickHouse Configuration
- Used for analytics and event storage
- HTTP interface on port 8123
- Connection timeout: 30s default
- Max connections: 10

### API Configuration
- Base URL: `http://localhost:8383/api/v1.0.0`
- Swagger: `http://localhost:8383/api-docs` (development only)
- Health check: `http://localhost:8383/api/health`

## Testing Patterns

Service tests should mock model injections:

```typescript
const mockModel = {
  findByPk: jest.fn(),
  findOne: jest.fn(),
  findAll: jest.fn(),
  create: jest.fn(),
};

beforeEach(async () => {
  const module = await Test.createTestingModule({
    providers: [
      FeatureService,
      {
        provide: getModelToken(Feature),
        useValue: mockModel,
      },
    ],
  }).compile();
});
```

## Performance Best Practices

1. **Always use `raw: true` for read-only queries** - Returns plain objects instead of Sequelize instances (faster)
2. **Select only needed columns** - Use `attributes: ['col1', 'col2']`
3. **Set max pagination size (200)** - Prevents DoS attacks
4. **Use indexes on frequently queried columns**
5. **Use transactions for multi-step operations**
6. **Implement caching for frequently accessed data** (Redis available)

## Git Workflow

Commits must follow [Conventional Commits](https://www.conventionalcommits.org/):

```
type(scope): subject

Examples:
feat(device): add smart gate integration
fix(permit): resolve workflow status issue
docs(readme): update API documentation
refactor(services): extract common pagination logic
test(users): add service unit tests
```

**Types:** feat, fix, docs, style, refactor, test, chore

Husky enforces:
- Pre-commit: Linting and formatting
- Commit-msg: Conventional commit format

## Troubleshooting

### "Model is declaring public class fields" warning
**Solution:** Add `declare` keyword to all model properties.

### Multiple RabbitMQ connections
**Cause:** MessageQueueModule imported in feature modules
**Solution:** Remove MessageQueueModule from feature module imports

### DTO transformation not working
**Cause:** Missing `@Expose()` decorators on DTO properties
**Solution:** Add `@Expose()` to all properties that should be returned

### Rate limiting issues behind proxy
**Already handled:** `ThrottlerBehindProxyGuard` extracts real IP from `X-Forwarded-For`

### Database connection pool exhaustion
**Check:** Ensure all queries complete and transactions are committed/rolled back

## Additional Resources
- Claude Code skill for this project: `.claude/skills/nestjs-sequelize/SKILL.md`
- Example modules: `src/modules/permit/`, `src/modules/device/`
