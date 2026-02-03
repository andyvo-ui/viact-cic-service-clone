# E2E Tests for Pull APIs

This directory contains end-to-end tests for the CIC SSSS API Framework Pull APIs (Device-004, Device-005, Software-004, Software-005).

## ⚠️ Important Notes

**These are PULL APIs - READ-ONLY tests:**
- Tests connect to the **PROVIDER database** (solution vendor), NOT CIC service database
- Tests **ONLY query/read data** - never create, update, or delete
- **DO NOT** truncate, modify, or delete any tables in provider database
- Tests use **existing data** in provider database

## Setup Instructions

### 1. Database Configuration

Before running tests, you need to configure the database connection to the **provider database**. The test helpers use placeholders that you need to replace with actual values from `.env.development`.

**Option 1: Set Environment Variables**

```bash
export DATABASE_HOST="provider-db-host"
export DATABASE_PORT="3306"
export DATABASE_USERNAME="provider-db-username"
export DATABASE_PASSWORD="provider-db-password"
export DATABASE_SCHEMA="provider-database-name"
```

**Option 2: Edit `test/e2e/helpers/database.helper.ts`**

Replace the placeholders in `getTestDatabaseConfig()`:
- `'enter db host'` → provider database host
- `'enter db username'` → provider database username
- `'enter db password'` → provider database password
- `'enter db schema'` → provider database name

### 2. Provider Database

- Tests connect to the **provider's database** (solution vendor)
- Ensure you have **read-only access** to provider database
- Tests will use **existing data** in provider database
- **No migrations needed** - provider database structure is already set up

### 3. Test Data

- Tests use **existing data** in provider database
- No seed data needed - tests query real provider data
- Ensure provider database has test data for:
  - Devices (various categories: smart-gate, lock-key, scaffold, mewp, etc.)
  - Software (e-permit, digitalised-tracking-system)
  - Companies (for siteId/cicSiteId mapping)

### 4. Authentication

Authentication is **bypassed** in E2E tests using `MockAuthGuard`. No OAuth tokens are required.

## Running Tests

```bash
# Run all E2E tests
npm run test:e2e

# Run specific test file
npm run test:e2e -- device-pull.e2e-spec.ts

# Run with coverage
npm run test:e2e -- --coverage
```

## Test Structure

```
test/e2e/
├── helpers/
│   ├── database.helper.ts    # Database connection (read-only)
│   ├── auth.helper.ts         # Mock auth guard (bypasses authentication)
│   └── api.helper.ts          # Test app creation and HTTP requests
└── *.e2e-spec.ts             # Test files
```

## Test Data Requirements

Tests expect existing data in provider database:

### Device Data
- Devices from various categories (smart-gate, lock-key, scaffold, mewp, etc.)
- Different `company_code` values (for siteId filtering)
- Different `pushAt` timestamps (for time range filtering)
- Various device statuses

### Software Data
- E-Permit records (`permits` table)
- Digitalized Tracking System records (`inventories` table)
- Different `company_code` values
- Different `createTime` timestamps (for sorting verification)

### Company Data
- Company records with `company_code` and `cicSiteId` mapping

## Notes

- Tests are **read-only** - no data modification
- Tests use existing provider database data
- Authentication is bypassed using `MockAuthGuard`
- Each test should be independent
- Tests verify API responses match CIC SSSS API Framework Baseline v0.12 spec

