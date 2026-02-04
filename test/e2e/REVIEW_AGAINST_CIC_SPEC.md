# Review E2E Tests Against CIC SSSS API Framework Baseline v0.12

## 📋 Findings from CIC Documentation

### Error Codes (from `docs/cic_general.md`, `docs/cic_device_pull.md`, `docs/cic_alert.md`)

| Code    | Message                | Description                                       |
| ------- | ---------------------- | ------------------------------------------------- |
| `10000` | `success`              | Success response                                  |
| `10001` | `Invalid param`        | Illegal parameters in request                     |
| `10002` | `Missing parameters`   | Required fields (e.g., `siteId`) are missing      |
| `40000` | ❌ **NOT IN CIC SPEC** | This is implementation-specific, NOT CIC standard |

### Software-004 Requirements (from `docs/cic_software.md`)

1. **Sorting**: **Descending by `createTime`** (line 234)
   - ❌ Current implementation sorts by `updated_at` DESC
   - ✅ Spec requires sorting by `createTime` DESC

2. **Missing Parameters**: Should return `code: 10002`
   - ❌ Current test expects `40000`
   - ✅ Should expect `10002`

3. **Invalid Parameters**: Should return `code: 10001`
   - ❌ Current test expects `40000`
   - ✅ Should expect `10001`

4. **Response Structure**:
   - ✅ `code: 10000` for success - CORRECT
   - ✅ `msg: "success"` - CORRECT
   - ✅ `data: { list, totalCount, pageNum, pageSize }` - CORRECT

### Software-005 Requirements

1. **Response Structure**:
   - ✅ `code: 10000` for success - CORRECT
   - ✅ `data` object (not array) - CORRECT
   - ✅ Category-specific properties (e.g., `plantToolProperties`) - CORRECT

## 🔴 Issues Found in Current Tests

### Issue 1: Wrong Error Code for Missing Parameters

**Location**: `test/e2e/software-digitalised-tracking-system.e2e-spec.ts:407`

- **Current**: `expect(response.body.code).toBe(40000);`
- **Should be**: `expect(response.body.code).toBe(10002);` (Missing parameters)

### Issue 2: Wrong Error Code for Invalid Parameters

**Locations**:

- Line 440: Invalid `pageNum` (negative)
- Line 453: Invalid `pageNum` (zero)
- Line 466: Invalid `pageSize` (exceeds max)
- **Current**: `expect(response.body.code).toBe(40000);`
- **Should be**: `expect(response.body.code).toBe(10001);` (Invalid param)

### Issue 3: Wrong Sorting Verification

**Location**: `test/e2e/software-digitalised-tracking-system.e2e-spec.ts:331`

- **Current**: Test accepts sorting by `updated_at` OR `createTime`
- **Should be**: Test MUST verify sorting by `createTime` DESC (spec requirement)
- **Note**: Implementation currently sorts by `updated_at`, but spec says `createTime`

## ✅ Correct Test Expectations (According to CIC Spec)

### Missing Parameters Test

```typescript
it('should return 10002 when both siteId and cicSiteId are missing', async () => {
  const response = await request(app.getHttpServer()).get(endpoint).expect(400);

  expect(response.body.code).toBe(10002); // Missing parameters (CIC spec)
  expect(response.body.msg).toContain('siteId'); // or mention missing params
});
```

### Invalid Parameters Test

```typescript
it('should return 10001 for invalid pageNum (negative)', async () => {
  const response = await request(app.getHttpServer())
    .get(endpoint)
    .query({
      siteId: 'XPC',
      pageNum: -1,
    })
    .expect(400);

  expect(response.body.code).toBe(10001); // Invalid param (CIC spec)
});
```

### Sorting Test

```typescript
it('should return list sorted by createTime descending (CIC spec requirement)', async () => {
  const response = await request(app.getHttpServer())
    .get(endpoint)
    .query({
      siteId: 'XPC',
      pageSize: 10,
    })
    .expect(200);

  const list = response.body.data.list;
  if (list.length > 1) {
    // Verify sorting by createTime DESC (spec requirement)
    for (let i = 0; i < list.length - 1; i++) {
      const current = new Date(
        list[i].plantToolProperties?.createTime,
      ).getTime();
      const next = new Date(
        list[i + 1].plantToolProperties?.createTime,
      ).getTime();
      expect(current).toBeGreaterThanOrEqual(next); // DESC order
    }
  }
});
```

## 📝 Action Items

1. ✅ Update error code expectations: `40000` → `10002` (missing params)
2. ✅ Update error code expectations: `40000` → `10001` (invalid params)
3. ⚠️ **Note**: Implementation sorts by `updated_at`, but spec requires `createTime`
   - Option A: Update test to verify `createTime` sorting (may fail if implementation doesn't match)
   - Option B: Keep current test but add comment that implementation differs from spec
   - **Recommendation**: Update test to match spec, and note that implementation needs to be fixed

## 🎯 Summary

Tests should validate against **CIC SSSS API Framework Baseline v0.12**, not against current implementation. If implementation doesn't match spec, tests should fail to indicate the discrepancy.
