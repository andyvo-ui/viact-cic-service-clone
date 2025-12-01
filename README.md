# Viact CIC Service

A production-ready NestJS microservice built with Sequelize ORM, MySQL database, and Test-Driven Design approach.

## 📋 Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Running the Application](#running-the-application)
- [Testing](#testing)
- [Deployment](#deployment)
- [API Documentation](#api-documentation)
- [Architecture](#architecture)
- [Code Quality](#code-quality)
- [Environment Variables](#environment-variables)

## 🎯 Overview

Viact CIC Service is a robust, scalable microservice built with NestJS framework. It follows industry best practices including:

- **Modular Architecture**: Clean separation of concerns with feature-based modules
- **Repository Pattern**: Abstraction layer for database operations
- **Test-Driven Design**: Comprehensive unit tests
- **API Documentation**: Auto-generated Swagger/OpenAPI documentation
- **Request Logging**: Detailed logging with execution time tracking
- **Standardized Responses**: Consistent API response format
- **Input Validation**: DTO-based validation with class-validator
- **Error Handling**: Global exception filters for consistent error responses

## ✨ Features

- 🚀 **NestJS 11** - Latest version with modular architecture
- 🗄️ **Sequelize ORM** - MySQL database
- ✅ **Validation** - DTO validation with class-validator
- 🔄 **Transform** - Response transformation with interceptors
- 📝 **Logging** - Request/response logging with execution time tracking
- 🧪 **Testing** - Test-Driven Design with Jest (Unit tests)
- 🔧 **Code Quality** - ESLint, Prettier, Husky, Commitlint
- 🌍 **Multi-Environment** - Environment-specific configurations
- 🏥 **Health Check** - Built-in health check endpoint
- 📚 **Swagger** - Auto-generated API documentation
- 🏗️ **Service Pattern** - Clean business logic layer
- 📦 **Yarn** - Fast, reliable dependency management
- 🔒 **Security** - Multiple security layers (Helmet, CORS, Rate Limiting)

## 🛠️ Tech Stack

### Core Framework

- **NestJS** v11.0.1 - Progressive Node.js framework
- **TypeScript** v5.7.3 - Type-safe JavaScript
- **Node.js** >= 20 - Runtime environment

### Database

- **MySQL** >= 8.0 - Relational database
- **Sequelize** v6.37.7 - ORM for Node.js
- **Sequelize TypeScript** v2.1.6 - TypeScript support for Sequelize

### Validation & Transformation

- **class-validator** v0.14.2 - Decorator-based validation
- **class-transformer** v0.5.1 - Object transformation

### Documentation

- **@nestjs/swagger** v11.2.1 - OpenAPI/Swagger integration
- **swagger-ui-express** v5.0.1 - Swagger UI

### Testing

- **Jest** v30.0.0 - Testing framework
- **Supertest** v7.0.0 - HTTP assertions
- **ts-jest** v29.2.5 - TypeScript preprocessor for Jest

### Security

- **Helmet** v8.1.0 - Security HTTP headers
- **@nestjs/throttler** v6.4.0 - Rate limiting protection
- **CORS** - Cross-Origin Resource Sharing configuration
- **Input Sanitization** - XSS and injection attack prevention

### Code Quality

- **ESLint** v9.18.0 - Linting
- **Prettier** v3.4.2 - Code formatting
- **Husky** v9.1.7 - Git hooks
- **Commitlint** v20.1.0 - Commit message linting

## 📁 Project Structure

```
src/
├── common/                    # Shared components
│   ├── decorators/           # Custom decorators
│   │   └── skip-throttle.decorator.ts  # Skip rate limiting decorator
│   ├── filters/              # Exception filters
│   │   └── http-exception.filter.ts
│   ├── guards/               # Authorization guards
│   │   └── throttler-behind-proxy.guard.ts  # Rate limiting guard with proxy support
│   ├── interceptors/         # Request/Response interceptors
│   │   ├── logging.interceptor.ts    # Request logging with execution time
│   │   └── transform.interceptor.ts   # Response standardization
│   └── pipes/                # Validation pipes
│       └── sanitize.pipe.ts  # Input sanitization pipe
├── config/                   # Configuration files
│   ├── database.config.ts     # Database configuration
│   └── security.config.ts     # Security configuration (CORS, Rate Limiting, Helmet)
├── database/                  # Database related
│   ├── config.js             # Database configuration
│   ├── database.module.ts    # Database module
│   └── seeders/              # Database seeders
├── modules/                   # Feature modules
│   └── users/                # User module (example)
│       ├── dto/              # Data Transfer Objects
│       │   ├── create-user.dto.ts
│       │   ├── update-user.dto.ts
│       │   └── user-response.dto.ts
│       ├── entities/         # Database entities
│       │   └── user.entity.ts
│       ├── users.controller.ts
│       ├── users.service.ts
│       ├── users.module.ts
│       └── users.service.spec.ts
├── app.controller.ts         # Root controller (health check)
├── app.service.ts            # Root service
├── app.module.ts             # Root module
└── main.ts                   # Application entry point

test/
```

## 📋 Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** >= 20.x
- **Yarn** >= 1.22.x
- **MySQL** >= 8.0
- **Git** (for version control)

## 🚀 Installation

1. **Clone the repository** (if applicable)

   ```bash
   git clone <repository-url>
   cd viact-cic-service
   ```

2. **Install dependencies**

   ```bash
   yarn install
   ```

3. **Set up environment variables**

   ```bash
   cp .env.example .env.development
   # Edit .env.development with your database credentials
   ```

## ⚙️ Configuration

### Environment Files

The project supports multiple environments:

- `.env.development` - Development environment
- `.env.uat` - UAT environment
- `.env.production` - Production environment

The active environment is determined by the `NODE_ENV` environment variable.

### Database Configuration

Database configuration is loaded from environment variables:

```env
DATABASE_HOST=localhost
DATABASE_PORT=3306
DATABASE_USERNAME=root
DATABASE_PASSWORD=password
DATABASE_SCHEMA=viact_cic_db
DB_LOGGING=false
```

### ClickHouse Configuration

ClickHouse configuration is loaded from environment variables:

```env
# ClickHouse Connection
CLICKHOUSE_HOST=localhost
CLICKHOUSE_PORT=8123
CLICKHOUSE_USERNAME=default
CLICKHOUSE_PASSWORD=
CLICKHOUSE_DATABASE=default

# Optional: Full URL (overrides host/port)
CLICKHOUSE_URL=http://localhost:8123

# Optional: Connection Settings
CLICKHOUSE_REQUEST_TIMEOUT=30000
CLICKHOUSE_MAX_OPEN_CONNECTIONS=10
CLICKHOUSE_COMPRESSION_REQUEST=false
CLICKHOUSE_COMPRESSION_RESPONSE=false
CLICKHOUSE_APPLICATION=viact-cic-service
CLICKHOUSE_LOGGING=false
```

### RabbitMQ Configuration

RabbitMQ configuration is loaded from environment variables:

```env
# RabbitMQ Connection
RABBITMQ_HOST=localhost
RABBITMQ_PORT=5672
RABBITMQ_USERNAME=guest
RABBITMQ_PASSWORD=guest
RABBITMQ_VHOST=/

# Optional: Full URL (overrides host/port/username/password)
# Format: amqp://username:password@host:port/vhost
RABBITMQ_URL=amqp://guest:guest@localhost:5672/

# Connection Retry Configuration
RABBITMQ_RETRY_MAX_ATTEMPTS=100000
RABBITMQ_RETRY_DELAY=2000
RABBITMQ_RETRY_EXPONENTIAL=false

# Channel Configuration
RABBITMQ_PREFETCH=10

# Queue Configuration
RABBITMQ_QUEUE_PREFIX=local
RABBITMQ_QUEUE_DURABLE=true
RABBITMQ_QUEUE_EXCLUSIVE=false
RABBITMQ_QUEUE_AUTO_DELETE=false
RABBITMQ_QUEUE_MAX_RETRY_COUNT=3
RABBITMQ_QUEUE_DRAFT_SUFFIX=draft

# Exchange Configuration
RABBITMQ_EXCHANGE_DURABLE=true
RABBITMQ_EXCHANGE_TYPE=topic
```

## 🏃 Running the Application

### Development Mode

```bash
# Start in watch mode (auto-reload on changes)
yarn dev

# Start in debug mode
yarn start:debug
```

### Production Mode

```bash
# Build the application
yarn build

# Start production server
yarn start:prod
```

### Standard Mode

```bash
yarn start
```

The application will be available at:

- **API Base URL**: http://localhost:8383/api/v1.0.0
- **Swagger Documentation**: http://localhost:8383/api-docs (development only)
- **Health Check**: http://localhost:8383/api/health

## 🧪 Testing

### Run all tests

```bash
yarn test
```

### Run tests in watch mode

```bash
yarn test:watch
```

### Run tests with coverage

```bash
yarn test:cov
```

### Run tests in debug mode

```bash
yarn test:debug
```

## 🚀 Deployment

### Prerequisites for Deployment

- **Docker** >= 20.10 (for containerized deployment)
- **Docker Compose** >= 2.0 (for containerized deployment)
- **MySQL** >= 8.0 (must be running separately, not included in deployment)
- **Node.js** >= 20 (for non-containerized deployment)

### Docker Deployment

#### Build Docker Image

```bash
# Build the production image
docker build -t viact-cic-service:latest .

# Or build with a specific tag
docker build -t viact-cic-service:v1.0.0 .
```

#### Run with Docker Compose

Deploy the application using Docker Compose:

```bash
# Create .env file for production
cp .env.example .env.production
# Edit .env.production with your production values
# Make sure to set DATABASE_HOST to your MySQL server address

# Start the application service
docker-compose up -d

# View logs
docker-compose logs -f app

# Stop the service
docker-compose down
```

**Note**: MySQL database must be running separately. Configure `DATABASE_HOST` in your `.env.production` file to point to your MySQL server.

#### Run Container Manually

If you prefer to run containers manually:

```bash
# Run the application container
docker run -d \
  --name viact-cic-service \
  -p 8383:8383 \
  -e NODE_ENV=production \
  -e DATABASE_HOST=your-mysql-host \
  -e DATABASE_PORT=3306 \
  -e DATABASE_USERNAME=your-db-username \
  -e DATABASE_PASSWORD=your-db-password \
  -e DATABASE_SCHEMA=viact_cic_db \
  -e CORS_ORIGIN=https://yourdomain.com \
  viact-cic-service:latest
```

**Note**: Ensure your MySQL database is accessible from the container. If MySQL is running on the host machine, use `host.docker.internal` (Mac/Windows) or the host's IP address (Linux) as `DATABASE_HOST`.

### Production Deployment

#### 1. Build the Application

```bash
# Install dependencies
yarn install --frozen-lockfile

# Build for production
yarn build
```

#### 2. Environment Configuration

Create a `.env.production` file with production values:

```env
NODE_ENV=production
PORT=8383

# Database Configuration
DATABASE_HOST=your-db-host
DATABASE_PORT=3306
DATABASE_USERNAME=your-db-username
DATABASE_PASSWORD=your-secure-password
DATABASE_SCHEMA=viact_cic_db
DB_LOGGING=false

# Security Configuration
CORS_ORIGIN=https://yourdomain.com,https://api.yourdomain.com
RATE_LIMIT_TTL=60
RATE_LIMIT_MAX=100
```

#### 3. Start the Application

```bash
# Using PM2 (recommended for production)
npm install -g pm2
pm2 start dist/main.js --name viact-cic-service

# Or using Node.js directly
NODE_ENV=production node dist/main
```

#### 4. Using PM2 (Process Manager)

PM2 is recommended for production deployments:

```bash
# Install PM2 globally
npm install -g pm2

# Start the application
pm2 start dist/main.js --name viact-cic-service

# Save PM2 configuration
pm2 save

# Setup PM2 to start on system boot
pm2 startup

# View logs
pm2 logs viact-cic-service

# Monitor
pm2 monit

# Restart
pm2 restart viact-cic-service

# Stop
pm2 stop viact-cic-service
```

### Docker Compose Configuration

The `docker-compose.yml` file includes:

- **Application Service**: NestJS application with health checks
- **Health Checks**: Automatic health monitoring
- **Environment Variables**: Configurable via `.env` file or environment variables

**Note**: MySQL database is not included in the Docker Compose configuration. You must run MySQL separately and configure the `DATABASE_HOST` environment variable to point to your MySQL server.

#### Environment Variables for Docker Compose

You can override default values by setting environment variables:

```bash
# Set environment variables
export DATABASE_HOST=your-mysql-host
export DATABASE_PORT=3306
export DATABASE_USERNAME=your-db-username
export DATABASE_PASSWORD=your_secure_password
export DATABASE_SCHEMA=viact_cic_db
export CORS_ORIGIN=https://yourdomain.com

# Start service
docker-compose up -d
```

Or create a `.env` file in the project root:

```env
DATABASE_HOST=your-mysql-host
DATABASE_PORT=3306
DATABASE_USERNAME=your-db-username
DATABASE_PASSWORD=your_secure_password
DATABASE_SCHEMA=viact_cic_db
CORS_ORIGIN=https://yourdomain.com
PORT=8383
RATE_LIMIT_TTL=60
RATE_LIMIT_MAX=100
```

**Important**: Make sure your MySQL database is accessible from the Docker container. If MySQL is on the same host:

- **Mac/Windows**: Use `host.docker.internal` as `DATABASE_HOST`
- **Linux**: Use the host's IP address or configure Docker network mode

### Health Checks

The application includes built-in health check endpoints:

- **Health Check**: `GET /api/health`

Docker containers use this endpoint for health monitoring. The health check:

- Runs every 30 seconds
- Has a 3-second timeout
- Allows 40 seconds for startup
- Retries 3 times before marking as unhealthy

### Production Best Practices

#### 1. Security

- ✅ Use strong database passwords
- ✅ Set `CORS_ORIGIN` to specific domains (not `*`)
- ✅ Use HTTPS in production
- ✅ Keep dependencies updated
- ✅ Use secrets management (AWS Secrets Manager, HashiCorp Vault, etc.)
- ✅ Enable database SSL connections
- ✅ Set appropriate rate limits

#### 2. Performance

- ✅ Use a reverse proxy (Nginx, Traefik) in front of the application
- ✅ Enable gzip compression
- ✅ Use a load balancer for high availability
- ✅ Monitor application metrics
- ✅ Set up log aggregation
- ✅ Use connection pooling for database

#### 3. Monitoring

- ✅ Set up application monitoring (New Relic, Datadog, etc.)
- ✅ Monitor database performance
- ✅ Set up alerting for errors and high latency
- ✅ Track API usage and rate limits
- ✅ Monitor disk space and memory usage

#### 4. Backup & Recovery

- ✅ Regular database backups
- ✅ Test backup restoration procedures
- ✅ Document disaster recovery plan
- ✅ Use database replication for high availability

### Reverse Proxy Configuration (Nginx)

Example Nginx configuration:

```nginx
upstream viact_cic_service {
    server localhost:8383;
}

server {
    listen 80;
    server_name api.yourdomain.com;

    # Redirect to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name api.yourdomain.com;

    ssl_certificate /path/to/certificate.crt;
    ssl_certificate_key /path/to/private.key;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;

    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css text/xml text/javascript application/json application/javascript application/xml+rss;

    location / {
        proxy_pass http://viact_cic_service;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 300s;
        proxy_connect_timeout 75s;
    }
}
```

### CI/CD Integration

#### GitHub Actions Example

```yaml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Build Docker image
        run: docker build -t viact-cic-service:${{ github.sha }} .

      - name: Push to registry
        run: |
          docker tag viact-cic-service:${{ github.sha }} your-registry/viact-cic-service:latest
          docker push your-registry/viact-cic-service:latest

      - name: Deploy to server
        run: |
          ssh user@server "docker pull your-registry/viact-cic-service:latest"
          ssh user@server "docker-compose up -d"
```

### Troubleshooting

#### Container won't start

```bash
# Check container logs
docker logs viact-cic-service

# Check if port is already in use
lsof -i :8383

# Verify environment variables
docker exec viact-cic-service env
```

#### Database connection issues

```bash
# Verify database connection from container
docker exec viact-cic-service node -e "const mysql = require('mysql2/promise'); (async () => { try { const conn = await mysql.createConnection({host: process.env.DATABASE_HOST, port: process.env.DATABASE_PORT, user: process.env.DATABASE_USERNAME, password: process.env.DATABASE_PASSWORD}); console.log('Connected!'); await conn.end(); } catch(e) { console.error('Connection failed:', e.message); } })()"

# Check if MySQL is accessible from host
# Replace with your actual MySQL host
ping your-mysql-host

# Verify environment variables
docker exec viact-cic-service printenv | grep DB_
```

#### Application errors

```bash
# View application logs
docker-compose logs -f app

# Check health endpoint
curl http://localhost:8383/api/health

# Verify environment configuration
docker exec viact-cic-service printenv
```

## 📚 API Documentation

### Swagger UI

Once the application is running, access the interactive API documentation at:

**http://localhost:8383/api-docs**

The Swagger UI provides:

- Complete API endpoint documentation
- Request/response schemas
- Try-it-out functionality
- Authentication configuration (if applicable)

### API Endpoints

All endpoints follow the format: `/api/v1.0.0/{module}/{endpoint}`

#### Health Check

- `GET /api/health` - Application health status (rate limiting disabled)
- `GET /api/v1.0.0` - Hello message

#### Users

- `POST /api/v1.0.0/users` - Create a new user
- `GET /api/v1.0.0/users` - Get all users
- `GET /api/v1.0.0/users/:id` - Get user by ID
- `PATCH /api/v1.0.0/users/:id` - Update user
- `DELETE /api/v1.0.0/users/:id` - Delete user

**Example**: `https://domain/api/v1.0.0/basicInfo/queryOrgInfoList`

### Response Format

All API responses follow a standardized format based on CIC API specification:

**Success Response (with data):**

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

**Success Response (without data):**

```json
{
  "code": 10000,
  "msg": "success"
}
```

**Error Response:**

```json
{
  "code": 40000,
  "msg": "Error message"
}
```

**Response Codes:**

- `10000`: Success
- `40000`: Bad Request
- `40100`: Unauthorized
- `40300`: Forbidden
- `40400`: Not Found
- `42900`: Too Many Requests
- `50000`: Internal Server Error

## 🏗️ Architecture

### Design Patterns

#### 1. Service Pattern

The service layer directly uses Sequelize models for database operations:

```
Controller → Service → Entity (Sequelize Model)
```

**Example:**

- `UsersController` calls `UsersService`
- `UsersService` injects `User` model using `@InjectModel(User)`
- Service methods directly interact with Sequelize model

#### 2. DTO Pattern

Data Transfer Objects are used for:

- **Input Validation**: `CreateUserDto`, `UpdateUserDto`
- **Output Mapping**: `UserResponseDto`

#### 3. Interceptor Pattern

Global interceptors handle:

- **Logging**: Request/response logging with execution time
- **Transformation**: Standardized response format

### Module Structure

Each feature module follows this structure:

```
modules/
└── feature-name/
    ├── dto/              # Data Transfer Objects
    ├── entities/         # Database entities (Sequelize models)
    ├── feature.controller.ts
    ├── feature.service.ts
    ├── feature.module.ts
    └── feature.service.spec.ts
```

### Global Modules

Some modules are marked as `@Global()` or configured with `isGlobal: true`, which means they are available throughout the entire application without needing to import them in feature modules.

**Global Modules (do NOT import in feature modules):**

1. **ConfigModule** - Configuration management
   - Configured with `isGlobal: true` in `AppModule`
   - Provides `ConfigService` for accessing environment variables
   - Available via dependency injection: `constructor(private configService: ConfigService)`

2. **MessageQueueModule** - Message queue abstraction
   - Marked with `@Global()` decorator
   - Provides `IMessageQueueService` and `IMessageQueueConnectionService`
   - Available via dependency injection: `constructor(@Inject('IMessageQueueService') private messageQueueService: IMessageQueueService)`
   - **Important**: Only import `MessageQueueModule.forRoot()` once in `AppModule`. Do NOT import it in feature modules.

3. **CommonModule** - Common services
   - Marked with `@Global()` decorator
   - Provides `CmpOAuthService` and `DotAiService`
   - Available via dependency injection: `constructor(private cmpOAuthService: CmpOAuthService)`

4. **ClickHouseModule** - ClickHouse database connection
   - Marked with `@Global()` decorator
   - Provides `ClickHouseService` for ClickHouse database operations
   - Available via dependency injection: `constructor(private clickhouseService: ClickHouseService)`
   - **Important**: Only import `ClickHouseModule.forRoot()` once in `AppModule`. Do NOT import it in feature modules.

**Non-Global Modules (must be imported):**

- **DatabaseModule** - Sequelize database connection
- **ThrottlerModule** - Rate limiting (configured globally but not marked as @Global)

**Example - Correct Module Setup:**

```typescript
// ✅ CORRECT - Feature module
@Module({
  imports: [
    SequelizeModule.forFeature([User]), // Non-global, must import
    // ConfigModule - NOT needed (global)
    // MessageQueueModule - NOT needed (global)
    // CommonModule - NOT needed (global)
    // ClickHouseModule - NOT needed (global)
  ],
  controllers: [UsersController],
  providers: [UsersService],
})
export class UsersModule {}
```

**Example - Incorrect Module Setup:**

```typescript
// ❌ INCORRECT - Don't import global modules
@Module({
  imports: [
    SequelizeModule.forFeature([User]),
    MessageQueueModule.forRoot(), // ❌ Don't do this! Creates duplicate instances
    CommonModule.forRoot(), // ❌ Don't do this! Creates duplicate instances
    ClickHouseModule.forRoot(), // ❌ Don't do this! Creates duplicate instances
  ],
  // ...
})
export class UsersModule {}
```

**Why this matters:**

- Importing global modules multiple times can create duplicate service instances
- This can lead to issues like:
  - Multiple RabbitMQ connections instead of one shared connection
  - Incorrect subscriber counting (counts reset for each instance)
  - Memory leaks and performance issues

## 🔧 Code Quality

### Linting

```bash
yarn lint
```

### Formatting

```bash
yarn format
```

### Git Hooks

The project uses Husky for Git hooks:

- **Pre-commit**: Runs linting and formatting checks
- **Commit-msg**: Validates commit messages with Commitlint

### Commit Message Format

Follow the [Conventional Commits](https://www.conventionalcommits.org/) specification:

```
type(scope): subject

body (optional)

footer (optional)
```

**Types:**

- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes
- `refactor`: Code refactoring
- `test`: Test changes
- `chore`: Build process or auxiliary tool changes

## 🌍 Environment Variables

### Required Variables

```env
# Application
NODE_ENV=development
PORT=8383

# Database
DATABASE_HOST=localhost
DATABASE_PORT=3306
DATABASE_USERNAME=root
DATABASE_PASSWORD=password
DATABASE_SCHEMA=viact_cic_db
DB_LOGGING=false

# ClickHouse
CLICKHOUSE_HOST=localhost
CLICKHOUSE_PORT=8123
CLICKHOUSE_USERNAME=default
CLICKHOUSE_PASSWORD=
CLICKHOUSE_DATABASE=default
CLICKHOUSE_LOGGING=false

# Security
CORS_ORIGIN=http://localhost:8383,http://localhost:3001
RATE_LIMIT_TTL=60
RATE_LIMIT_MAX=100
REQUEST_JSON_LIMIT=1mb
REQUEST_URLENCODED_LIMIT=1mb
```

### Security Configuration

- **CORS_ORIGIN**: Comma-separated list of allowed origins. Defaults to localhost in development, empty array in production.
- **RATE_LIMIT_TTL**: Time window in seconds for rate limiting (default: 60).
- **RATE_LIMIT_MAX**: Maximum number of requests per time window (default: 100).
- **REQUEST_JSON_LIMIT**: Maximum size for JSON request payloads (default: 1mb). Prevents DoS attacks via large payloads.
- **REQUEST_URLENCODED_LIMIT**: Maximum size for URL-encoded request payloads (default: 1mb). Prevents DoS attacks via large payloads.

### Optional Variables

```env
# Logging
LOG_LEVEL=info

# ClickHouse Advanced Configuration
CLICKHOUSE_URL=http://localhost:8123
CLICKHOUSE_REQUEST_TIMEOUT=30000
CLICKHOUSE_MAX_OPEN_CONNECTIONS=10
CLICKHOUSE_COMPRESSION_REQUEST=false
CLICKHOUSE_COMPRESSION_RESPONSE=false
CLICKHOUSE_APPLICATION=viact-cic-service
```

## 📦 API Version

The API version is **v1.0.0**.

## 🔒 Security Features

The application implements multiple layers of security:

### 1. Helmet - HTTP Security Headers

Helmet sets various HTTP headers to help protect the application from common web vulnerabilities:

- **Content-Security-Policy**: Prevents XSS attacks
- **X-Content-Type-Options**: Prevents MIME type sniffing
- **X-Frame-Options**: Prevents clickjacking
- **X-XSS-Protection**: Enables browser's XSS filter
- **Strict-Transport-Security**: Enforces HTTPS connections

### 2. CORS (Cross-Origin Resource Sharing)

CORS is configured to control which origins can access the API:

- Configurable allowed origins via `CORS_ORIGIN` environment variable
- Credentials support enabled
- Specific HTTP methods and headers allowed
- Preflight request caching (24 hours)

### 3. Rate Limiting

Rate limiting protects the API from abuse and DDoS attacks:

- **Default**: 100 requests per 60 seconds per IP address
- **Configurable** via environment variables (`RATE_LIMIT_TTL`, `RATE_LIMIT_MAX`)
- **IP Tracking**: Supports proxy headers (`X-Forwarded-For`) for accurate IP detection
- **Response Headers**: Includes rate limit information in response headers:
  - `X-RateLimit-Limit`: Maximum requests allowed
  - `X-RateLimit-Window`: Time window in seconds
  - `X-RateLimit-Policy`: Rate limit policy
- **Error Handling**: Returns `429 Too Many Requests` with standardized error response
- **Exclusions**: Health check endpoint excluded using `@SkipThrottle()` decorator

### 4. Input Validation & Sanitization

- **DTO Validation**: All inputs validated using `class-validator`
- **Whitelist**: Only allowed properties accepted (`forbidNonWhitelisted: true`)
- **Sanitization**: XSS and injection attack prevention via `SanitizePipe`
- **Error Messages**: Hidden in production for security

### 5. Global API Prefix

All endpoints are prefixed with `/api` for:

- API versioning support
- Easier routing and reverse proxy configuration
- Clear separation from static assets

### 6. Swagger Security

- Swagger UI only available in non-production environments
- JWT Bearer authentication support configured
- API documentation protected from public access in production

## 📝 Logging

The application includes comprehensive logging:

1. **Request Logging**: Logs all incoming requests with:
   - HTTP method and URL
   - Client IP address
   - User-Agent
   - Execution time

2. **Service Logging**: Each service has its own logger instance

3. **Error Logging**: Detailed error logging with stack traces

### Log Format

```
[Context] Log message
```

Example:

```
[UsersService] Creating user with email: user@example.com
[LoggingInterceptor] Completed: POST /users - Status: 201 - Execution Time: 45ms
```

## 🎯 Best Practices

### Sequelize Entity Best Practices

#### Using `declare` for Model Attributes

When defining Sequelize models with TypeScript, always use the `declare` keyword for model attributes to avoid shadowing Sequelize's internal getters and setters.

**❌ Incorrect:**

```typescript
@Column({
  type: DataType.STRING(100),
  allowNull: false,
})
name: string; // This creates a class field that shadows Sequelize's getters/setters
```

**✅ Correct:**

```typescript
@Column({
  type: DataType.STRING(100),
  allowNull: false,
})
declare name: string; // Only declares type for TypeScript, doesn't create class field
```

**Why?**

- Sequelize automatically creates getters and setters for each attribute
- Declaring class fields (without `declare`) creates actual properties that shadow these getters/setters
- This can cause issues when Sequelize tries to access or modify attributes
- Using `declare` tells TypeScript to only use this for type checking, not to create a runtime property

**Warning to avoid:**

```
Warning: Model "User" is declaring public class fields for attribute(s): "name", "email", "phone", "isActive".
These class fields are shadowing Sequelize's attribute getters & setters.
```

**Solution:**
Add `declare` keyword to all model attributes:

```typescript
export class User extends Model<User> {
  @Column({ type: DataType.UUID, primaryKey: true })
  declare id: string;

  @Column({ type: DataType.STRING(100) })
  declare name: string;

  @Column({ type: DataType.STRING(100) })
  declare email: string;

  // ... other attributes
}
```

### General Best Practices

1. **Always use DTOs** for input validation and output mapping
2. **Inject Sequelize models** directly in services using `@InjectModel`
3. **Add logging** to all service methods
4. **Write tests** before implementing features (TDD)
5. **Follow naming conventions** (PascalCase for classes, camelCase for methods)
6. **Use Swagger decorators** for API documentation
7. **Handle errors** appropriately with proper HTTP status codes
8. **Keep modules** focused and cohesive

## 📦 Dependencies

### Production Dependencies

- `@nestjs/common` - NestJS common utilities
- `@nestjs/core` - NestJS core framework
- `@nestjs/config` - Configuration module
- `@nestjs/platform-express` - Express platform
- `@nestjs/sequelize` - Sequelize integration
- `@nestjs/swagger` - Swagger/OpenAPI integration
- `class-validator` - Validation decorators
- `class-transformer` - Object transformation
- `mysql2` - MySQL driver
- `sequelize` - ORM
- `sequelize-typescript` - TypeScript support
- `swagger-ui-express` - Swagger UI

### Development Dependencies

- `@nestjs/cli` - NestJS CLI
- `@nestjs/testing` - Testing utilities
- `@types/*` - TypeScript type definitions
- `eslint` - Linting
- `prettier` - Code formatting
- `husky` - Git hooks
- `commitlint` - Commit message linting
- `jest` - Testing framework
- `supertest` - HTTP assertions
- `ts-jest` - Jest TypeScript preprocessor

## 🤝 Contributing

1. Create a feature branch
2. Make your changes
3. Write/update tests
4. Ensure all tests pass
5. Run linting and formatting
6. Commit with conventional commit message
7. Create a pull request

## 📄 License

UNLICENSED - Private project

## 👥 Authors

- Your Name - Initial work

## 🙏 Acknowledgments

- NestJS team for the amazing framework
- Sequelize team for the ORM
- All contributors and maintainers

---

**Version**: 1.0.0  
**Last Updated**: January 2024
