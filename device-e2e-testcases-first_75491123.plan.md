---
name: Device-e2e-testcases-first
overview: Define spec-based E2E test cases for Device-004/005 (all category4S values) and a real UMS OAuth helper that follows the provided curl, then implement an auditor-ready Jest/Supertest suite that validates response structures against CIC SSSS API Framework Baseline v0.12 (including Appendix B per-category fields).
todos:
  - id: finalize-testcase-matrix
    content: Finalize the Device-004/005 test-case matrix and per-category expected schemas (Appendix B), including invalid category behaviors per spec.
    status: pending
  - id: update-plan-for-real-auth
    content: Update harness approach to fetch real UMS token per curl and keep UmsAuthGuard (no bypass/stub).
    status: pending
  - id: prepare-implementation-files
    content: Plan the exact helper/spec file layout under `test/e2e/support/` and `test/e2e/device-pull.e2e-spec.ts`.
    status: pending
isProject: false
---

# DeviceController E2E (spec-based, auditor-ready)

## Test case catalog (Device-004/005)

### Shared precondition: obtain bearer token (OAuth client_credentials)

- **TC-AUTH-001 GetAccessToken**
  - **Request**: `POST ${UMS_HOST}/api/v1/clients/token`
    - Header: `Content-Type: application/json`
    - Body: `{ "grant_type": "client_credentials", "client_id": "${E2E_UMS_CLIENT_ID}", "client_secret": "${E2E_UMS_CLIENT_SECRET}" }`
  - **Expect**: `200`, JSON contains `access_token` (string), `token_type` (Bearer), `expires_in` (number).
  - **Notes**: Cache token per test run; refresh if expired.

### Device-004: `GET /api/v1/devices` (Baseline v0.12 §5.1.4, p.49-52)

- **TC-DEV004-001 UnauthorizedMissingBearer**
  - **Request**: no `authorization` header
  - **Expect**: HTTP `401`, envelope `{ code: 40100, msg }`.
- **TC-DEV004-002 MissingParamsSiteIdAndCicSiteId**
  - **Request**: `category4S=<valid>` but omit both `siteId` and `cicSiteId`
  - **Expect (spec)**: HTTP `400`, envelope `{ code: 10002, msg }` (missing parameters).
- **TC-DEV004-003 MissingParamCategory4S**
  - **Request**: provide `siteId` but omit `category4S`
  - **Expect (spec)**: HTTP `400`, envelope `{ code: 10002, msg }`.
- **TC-DEV004-004 InvalidPagination**
  - **Request**: `pageNum=0` or `pageSize=201`
  - **Expect (spec)**: HTTP `400`, envelope `{ code: 10001, msg }` (invalid param).
- **TC-DEV004-005 InvalidTimeFormat**
  - **Request**: `startTime=not-iso` (or `endTime=not-iso`)
  - **Expect (spec)**: HTTP `400`, envelope `{ code: 10001, msg }`.
- **TC-DEV004-006 DefaultPaginationContract**
  - **Request**: omit `pageNum`/`pageSize`
  - **Expect (spec)**: HTTP `200`, envelope `{ code: 10000, msg: 'success', data: { list: [], totalCount, pageNum: 1, pageSize: 10 } }`.
- **TC-DEV004-007 FilterByDeviceSn**
  - **Request**: set `deviceSn=<vendor_sn>`
  - **Expect (spec)**: HTTP `200`, all returned items’ `deviceProperties.deviceSn` match the queried SN.
- **TC-DEV004-008 SortingByPushAtDesc**
  - **Request**: normal query returning >=2 items
  - **Expect (spec)**: list is sorted by `pushAt` descending.
- **TC-DEV004-009 StartEndTimeRangeFilter**
  - **Request**: set `startTime` and `endTime`
  - **Expect (spec)**: all returned items have `pushAt` within 
    - `pushAt >= startTime` and `pushAt <= endTime`.
- **TC-DEV004-010 Category4SMatrix_AllValues**
  - **Input set**: all `CicDeviceCategory` enum values:
    - `ai-monitoring`, `smart-monitoring-device`, `tower-crane`, `mobile-plant-operation`, `confined-space`, `lock-key`, `scaffold-coupler`, `mewp`, `others`, `smart-gate`, `digitalised-tracking-system`
  - **Request**: for each value, call Device-004 with `siteId` (or `cicSiteId`) and auth header.
  - **Expect (spec)**:
    - For categories defined as **IoT device categories** (Appendix A/B): HTTP `200`, `code=10000`, and **every list item** conforms to the per-category schema in Appendix B.
    - For categories that are **not valid device categories** for this endpoint (e.g. `digitalised-tracking-system`): HTTP `400`, `code=10001`.

### Per-category data structure expectations (Appendix B excerpts)

For every returned device item:

- **Common required** (all categories):
  - `category4S` (string), `siteId` (string), `pushAt` (ISO 8601 string), `deviceProperties.deviceSn` (string), `deviceProperties.deviceName` (string).
  - `cicSiteId` recommended when available.
- **ai-monitoring / tower-crane / mobile-plant-operation**:
  - **Required**: `machineProperties.machineId` (string), `machineProperties.machineType` (string)
  - **Additional**: `additionalProperties.streamUrl` (string), `additionalProperties.remark` (string), `additionalProperties.locationDesc` for ai-monitoring.
- **confined-space**:
  - **Required**: `deviceProperties.spaceName` (string), `deviceProperties.locationType` (1|2)
  - **Location rule**:
    - If `locationType=1`: require `longitude` and `latitude`.
    - If `locationType=2`: require `planX` and `planY`.
- **lock-key** (Appendix B p.111-112):
  - **Required**: `deviceProperties.lockType` (1-5), `deviceProperties.blnState` (1-3), `deviceProperties.locationType` (1|2)
  - **Additional**: `additionalProperties.locationUrl`, `planX`, `planY`, `locationDesc`, `remark`.
  - **Location rule** same as confined-space.
- **scaffold-coupler**:
  - **Required**: `deviceProperties.expirationTime` (ISO 8601), `deviceProperties.deviceType` (1-3), `deviceProperties.direction` (string)
- **mewp / others / smart-monitoring-device**:
  - As per Appendix B: minimal deviceProperties + optional `additionalProperties.remark`.

### Device-005: `GET /api/v1/devices/{deviceSN}` (Baseline v0.12 §5.1.5, p.53-55)

- **TC-DEV005-001 UnauthorizedMissingBearer**
  - **Request**: no auth header
  - **Expect**: HTTP `401`, `{ code: 40100 }`.
- **TC-DEV005-002 HappyPathByKnownDeviceSn (per category)**
  - **Precondition**: obtain a known `deviceSN` (from Device-004 list or provided by env)
  - **Expect (spec)**: HTTP `200`, `code=10000`, `data` matches Appendix B schema for that category.
- **TC-DEV005-003 NotFoundDeviceSn**
  - **Request**: query a non-existent SN
  - **Expect (spec)**: HTTP `404`, `{ code: 40400, msg }`.

## Best-practice approach we will apply (not copying existing tests)

- **Black-box** via HTTP (`supertest`) against a real Nest app.
- **No hardcoded secrets** in repo; use env vars.
- **Parameterize** category tests; centralize schema assertions per category.
- **Fail fast with actionable messages** when required env vars are missing.
- **Keep external dependencies controlled**:
  - We must prevent RabbitMQ/ClickHouse from breaking pull-API tests (override with no-op stubs in the test module).

## Implementation plan (after you accept)

- Add `test/e2e/support/ums-auth.ts` implementing **TC-AUTH-001**.
- Add `test/e2e/support/test-app.factory.ts` creating app from `AppModule` and overriding RabbitMQ + ClickHouse providers (no-op) while keeping real `UmsAuthGuard`.
- Add `test/e2e/support/cic-schema-assertions.ts`:
  - CIC envelope assertions
  - ISO 8601 validators
  - Per-`category4S` structural assertions per Appendix B
- Add `test/e2e/device-pull.e2e-spec.ts` implementing Device-004/005 cases and category matrix.
- Update `test/e2e/README.md` with required env vars:
  - `UMS_HOST`, `E2E_UMS_CLIENT_ID`, `E2E_UMS_CLIENT_SECRET`
  - `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `DATABASE_SCHEMA`
  - `E2E_DEVICE_SITE_ID` (or `E2E_DEVICE_CIC_SITE_ID`)

## Known gaps this E2E will reveal (useful for certification readiness)

- The spec requires `machineProperties` for some categories; current API DTOs may omit it. The tests will surface this objectively.

