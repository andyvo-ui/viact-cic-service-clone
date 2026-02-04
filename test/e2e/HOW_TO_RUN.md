# How to Run E2E Tests

## Prerequisites

1. **Database Configuration**: Replace placeholders in `test/e2e/helpers/database.helper.ts` OR set environment variables
2. **Provider Database Access**: Ensure you have read-only access to provider database
3. **Test Data**: Provider database should have existing data (no seed needed)

## Quick Start

### Step 1: Configure Database

**Option A: Set Environment Variables (Recommended)**

```bash
export DATABASE_HOST="your-provider-db-host"
export DATABASE_USERNAME="your-provider-db-username"
export DATABASE_PASSWORD="your-provider-db-password"
export DATABASE_SCHEMA="your-provider-database-name"
export DATABASE_PORT="3306"  # Optional, default is 3306
```

**Option B: Edit `test/e2e/helpers/database.helper.ts`**

Replace placeholders:

```typescript
host: process.env.DATABASE_HOST || 'enter db host',  // ← Replace this
username: process.env.DATABASE_USERNAME || 'enter db username',  // ← Replace this
password: process.env.DATABASE_PASSWORD || 'enter db password',  // ← Replace this
database: process.env.DATABASE_SCHEMA || 'enter db schema',  // ← Replace this
```

### Step 2: Update Test Data References

Edit `test/e2e/software-digitalised-tracking-system.e2e-spec.ts` and replace:

- `'XPC'` → your actual `siteId` from provider database (line ~40, ~50, etc.)
- `123456789` → your actual `cicSiteId` from provider database (line ~50)

### Step 3: Run Tests

```bash
# Run all E2E tests
npm run test:e2e

# Run specific test file
npm run test:e2e -- software-digitalised-tracking-system.e2e-spec.ts

# Run with watch mode (auto-rerun on file changes)
npm run test:e2e:watch

# Run with coverage
npm run test:e2e:cov

# Run specific test by name pattern
npm run test:e2e -- -t "should return paginated list"

# Run in verbose mode (see all test output)
npm run test:e2e -- --verbose
```

## Expected Output

```
PASS  test/e2e/software-digitalised-tracking-system.e2e-spec.ts
  Software Pull APIs - Digitalised Tracking System (E2E)
    Software-004: Query software related data
      Happy Path
        ✓ should return paginated list with valid category4S and siteId (1234 ms)
        ✓ should return paginated list with cicSiteId instead of siteId (567 ms)
        ✓ should use default pagination (pageNum=1, pageSize=10) (234 ms)
        ✓ should support custom pagination (345 ms)
        ✓ should return list sorted by createTime descending (456 ms)
        ✓ should return software with plantToolProperties (567 ms)
        ✓ should return correct totalCount matching list length across pages (678 ms)
      Edge Cases & Validation
        ✓ should return 400 when both siteId and cicSiteId are missing (123 ms)
        ✓ should return empty list when no software matches (234 ms)
        ...
    Software-005: Query software properties by ID
      Happy Path
        ✓ should return single software by machineId (345 ms)
        ...
```

## Troubleshooting

### Error: "Please replace database configuration placeholders"

**Solution**: Replace placeholders in `test/e2e/helpers/database.helper.ts` or set environment variables.

### Error: Connection refused / Cannot connect to database

**Solution**:

- Check database host, port, username, password are correct
- Ensure provider database is accessible from your machine
- Check firewall/network settings
- Verify database server is running

### Error: Empty results / No data found

**Solution**:

- Verify provider database has data for the `siteId` you're using
- Check `inventories` table has records with matching `company_code`
- Update `siteId` in test file to match actual data in provider database
- Query provider database directly to verify data exists:
  ```sql
  SELECT * FROM inventories WHERE company_code = 'YOUR_SITE_ID' LIMIT 5;
  ```

### Error: Authentication failed

**Solution**:

- E2E tests use `MockAuthGuard` to bypass authentication
- If you see auth errors, check that `MockAuthGuard` is properly configured in test setup
- Verify `UmsAuthGuard` is being overridden correctly

### Error: Module not found / Import errors

**Solution**:

- Run `npm install` to ensure all dependencies are installed
- Check that `jest-e2e.json` config is correct
- Verify TypeScript paths are configured correctly

### Error: Test timeout

**Solution**:

- Increase timeout in `jest-e2e.json` if needed (currently 30 seconds)
- Check database connection is fast
- Verify provider database is not overloaded

## Test Data Requirements

Ensure provider database has:

### For Digitalised Tracking System:

- `inventories` table with records
- `company_code` matching your test `siteId` (e.g., 'XPC')
- `equipmentId` values for Software-005 tests
- `companies` table with `company_code` and `cicSiteId` mapping
- `object_mapping` table (optional, for location data)
- `inventory_certificates` table (optional, for certificate data)

### Verify Data Exists:

```sql
-- Check inventories
SELECT COUNT(*) FROM inventories WHERE company_code = 'XPC';

-- Check companies mapping
SELECT * FROM companies WHERE company_code = 'XPC';

-- Get sample equipmentId for Software-005 tests
SELECT equipmentId FROM inventories WHERE company_code = 'XPC' LIMIT 1;
```

## Notes

- Tests are **read-only** - they only query data, never modify
- Tests use **real provider database** - ensure you have read access
- Each test is independent and can be run separately
- Test timeout is set to 30 seconds per test
- Authentication is bypassed using `MockAuthGuard`
- Tests verify API responses match CIC SSSS API Framework Baseline v0.12 spec

## Next Steps

After running tests successfully:

1. Review test results and fix any failing tests
2. Update `siteId` values if needed based on actual provider data
3. Add more test cases as needed
4. Write E2E tests for other modules (Device-004, Device-005, etc.)
