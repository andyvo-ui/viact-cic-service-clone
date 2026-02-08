# E2E Tests for CIC SSSS API Framework Pull APIs

This directory contains end-to-end tests for the CIC SSSS API Framework Baseline v0.12 Pull APIs (Device-004, Device-005, Software-004, Software-005).

## Overview

**These are PULL APIs - READ-ONLY tests:**

- Tests connect to the **PROVIDER database** (solution vendor), NOT CIC service database
- Tests **ONLY query/read data** - never create, update, or delete
- Tests use **real UMS authentication** (OAuth client_credentials)
- Tests verify API responses match CIC SSSS API Framework Baseline v0.12 spec

## Test File Structure

```
test/e2e/
├── helpers/
│   ├── ums-auth.helper.ts       # Real UMS OAuth token fetcher
│   ├── cic-assertions.helper.ts # CIC spec validation helpers
│   ├── test-app.helper.ts       # NestJS test app factory
│   ├── database.helper.ts       # Database connection config
│   ├── auth.helper.ts           # Mock auth guard (legacy)
│   └── api.helper.ts            # Test app creation helpers (legacy)
├── device-pull-common.e2e-spec.ts           # Common auth/validation/pagination tests
├── device-pull-smart-monitoring-device.e2e-spec.ts
├── device-pull-tower-crane.e2e-spec.ts
├── device-pull-mobile-plant-operation.e2e-spec.ts
├── device-pull-ai-monitoring.e2e-spec.ts
├── device-pull-confined-space.e2e-spec.ts
├── device-pull-lock-key.e2e-spec.ts
├── device-pull-mewp.e2e-spec.ts
└── software-digitalised-tracking-system.e2e-spec.ts
```

## Environment Configuration

Tests automatically load environment variables from `.env.development` using dotenv.

### Required Variables (in .env.development)

```bash
# UMS Authentication
OAUTH_HOST=https://ums-ai-dev.viact.net/api/v1/clients/token
E2E_UMS_CLIENT_ID=cic_sp1
E2E_UMS_CLIENT_SECRET=your-client-secret

# Database Connection
DATABASE_HOST=provider-db-host
DATABASE_PORT=3306
DATABASE_USERNAME=provider-db-username
DATABASE_PASSWORD=provider-db-password
DATABASE_SCHEMA=provider-database-name
```

### Test Data Selectors (Optional - defaults shown)

```bash
E2E_DEVICE_SITE_ID=XPC
E2E_DEVICE_CIC_SITE_ID=1001
```

## Running Tests

```bash
# Run all E2E tests
pnpm test:e2e

# Run all Device Pull API tests
pnpm test:e2e -- device-pull

# Run specific category test
pnpm test:e2e -- device-pull-lock-key.e2e-spec.ts

# Run common validation tests only
pnpm test:e2e -- device-pull-common.e2e-spec.ts

# Run with verbose output
pnpm test:e2e -- --verbose

# Run specific test by name
pnpm test:e2e -- -t "should return 401"

# Run E2E with coverage (generates e2e report + coverage report)
pnpm test:e2e:cov
```

### Reports and coverage

- **E2E test report (HTML):** `reports/e2e-report.html` — generated for every `test:e2e` / `test:e2e:cov` run.
- **E2E coverage report:** When you run `pnpm test:e2e:cov`, coverage is written to `reports/coverage-e2e/` (open `reports/coverage-e2e/index.html` for the HTML report). Coverage is collected from `src/` only (spec files and `main.ts` excluded).

### Smart Gate Push Tests (Device-001/002/003, Alert-001/002)

The Smart Gate push E2E suites validate the Smart Gate → CIC push flows for devices and alerts using a stubbed CMP client:

- `test/e2e/smart-gate-push-devices.e2e-spec.ts`
  - Covers `handleDeviceCreate`, `handleDeviceUpdate`, `handleDeviceDelete`
  - Verifies CIC Device-001/002/003 payload structures for Smart Gate (projected as `category4S=others`)
- `test/e2e/smart-gate-push-alerts.e2e-spec.ts`
  - Covers `handleAlertCreate`, `handleAlertUpdate`
  - Verifies CIC Alert-001/002 payload structures for Smart Gate (projected as `category4S=others`)

These tests:

- Use a dedicated Nest `TestingModule` factory in `test/e2e/support/push-test.module.ts`
- Stub `CmpOAuthService.callApi` (no real CMP network calls; always returns HTTP 200 with `code=10000`)
- Stub `IMessageQueueService` (no real RabbitMQ connection)
- Use in-memory fixtures only (no database access required)

Run them with:

```bash
pnpm test:e2e -- smart-gate-push-devices.e2e-spec.ts
pnpm test:e2e -- smart-gate-push-alerts.e2e-spec.ts
```

They can also be run together with all other E2E tests via `pnpm test:e2e`.

## Test Data Requirements

### Device Data (siteId=XPC required for all)

Tests require device data for `siteId=XPC` in these CIC v0.12 IoT categories:

- `smart-monitoring-device` - Wearables (smart watches, helmets)
- `tower-crane` - Tower cranes with machineProperties
- `mobile-plant-operation` - Mobile machinery with machineProperties
- `ai-monitoring` - AI cameras with machineProperties
- `confined-space` - Gas sensors with locationType
- `lock-key` - Smart locks with lockType, blnState, locationType
- `mewp` - Mobile Elevating Work Platforms

### Company settings for ai-monitoring / tower-crane / mobile-plant-operation

Device pull for `ai-monitoring`, `tower-crane`, and `mobile-plant-operation` uses the same Monitor data and classifies by `company_settings`:

- Ensure the test company (e.g. XPC) exists in `companies` and has a row in `company_settings` for:
  - key `danger-zone-tower-crane_sub_engines`, value a JSON array of engine names (e.g. `["danger-zone-tower-crane"]`)
  - key `danger-zone-dl_sub_engines`, value a JSON array of engine names (e.g. `["danger-zone-dl"]`)
- `company_settings.company_id` must match the company’s primary key (e.g. `companies.id`).
- For `ai-monitoring` to return devices, at least one monitor for that site must have `engines` empty or with no overlap to either sub_engines list.

### Verify Data Exists

```sql
-- Check device counts per category for siteId XPC
SELECT 'smart_watches' as category, COUNT(*) FROM smart_watches WHERE company_code = 'XPC'
UNION SELECT 'monitors' as category, COUNT(*) FROM monitors WHERE company_code = 'XPC'
UNION SELECT 'gas_sensors' as category, COUNT(*) FROM gas_sensors WHERE company_code = 'XPC'
UNION SELECT 'smart_lock_device_info' as category, COUNT(*) FROM smart_lock_device_info WHERE company_code = 'XPC';
```

## CIC v0.12 Compliance Coverage

### Device-004 (GET /api/v1/devices)

- ✅ Authentication (401 for missing/invalid bearer)
- ✅ Required params validation (category4S, siteId OR cicSiteId)
- ✅ Invalid params validation (pageNum, pageSize, startTime, endTime)
- ✅ Software category rejection (e-permit, digitalised-tracking-system, vr-training)
- ✅ Pagination defaults (pageNum=1, pageSize=10, max 200)
- ✅ Sorting by pushAt descending
- ✅ Time range filtering (startTime, endTime)
- ✅ deviceSn filtering
- ✅ Per-category Appendix B field validation

### Device-005 (GET /api/v1/devices/:deviceSn)

- ✅ Authentication validation
- ✅ deviceSn format validation (category prefix required)
- ✅ Single device retrieval
- ✅ Per-category Appendix B field validation

## Notes

- Tests are **read-only** - no data modification
- Tests use **real UMS authentication** tokens
- RabbitMQ and ClickHouse are stubbed (not required for pull APIs)
- Each test file is independent and can run in isolation
- Test timeout is 30 seconds per test (configurable in jest-e2e.json)
