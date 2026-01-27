# MCP Software API Implementation Summary

## Overview

Implemented generic Software APIs in `McpService` following CIC SSSS API Framework Baseline v0.12 for Software Data Management (Section 5.2).

## Files Created

### 1. Enums
- **`src/modules/mcp/enums/software-category.enum.ts`**
  - Defines software categories: `E_PERMIT`, `DIGITALIZED_TRACKING_SYSTEM`, `VR_TRAINING`

### 2. Interfaces
- **`src/modules/mcp/interfaces/mcp-software.interface.ts`**
  - `McpSoftwareBaseData`: Base structure with siteId, cicSiteId, category4S
  - `McpSoftware`: For POST operations (create)
  - `McpSoftwareUpdate`: For PATCH operations (update with ID)
  - `McpSoftwareDelete`: For DELETE operations
  - `EPermitProperties`: Type-safe interface for e-permit fields
  - `PlantToolProperties`: Type-safe interface for digitalized tracking system fields

- **`src/modules/mcp/interfaces/mcp-software-mapper.interface.ts`**
  - Generic mapper interface with comprehensive documentation
  - Methods: `toCreate()`, `toUpdate()`, `toDelete()`
  - Includes usage examples

### 3. Updated Files
- **`src/modules/mcp/interfaces/mcp-log.interface.ts`**
  - Added `SOFTWARE` to `McpLogResource` enum
  - Made `McpLogEntry` fields more flexible to support both devices and software

- **`src/modules/mcp/services/mcp.service.ts`**
  - Added three new methods:
    1. `pushSoftware()` - Create software records via POST
    2. `updateSoftware()` - Update software records via PATCH
    3. `deleteSoftware()` - Delete software records via DELETE
  - Added `logSoftwareGroupedBySite()` helper method for software-specific logging

### 4. Barrel Exports
- **`src/modules/mcp/interfaces/index.ts`** - Centralized interface exports
- **`src/modules/mcp/enums/index.ts`** - Centralized enum exports

### 5. Documentation
- **`docs/mcp-software-api-usage.md`** - Comprehensive usage guide with examples

## API Implementation Details

### Generic Design

The implementation is **fully generic** and supports any software type by:

1. **Dynamic property keys**: Using TypeScript index signatures `[key: string]: unknown` to allow properties like:
   - `epermitProperties` for e-permits
   - `plantToolProperties` for tracking systems
   - `trainingProperties` for VR training (future)

2. **Dynamic ID extraction**: The `id` field in update/delete operations can represent:
   - `epermitId` for e-permits
   - `machineId` for tracking systems
   - `trainingId` for VR training

3. **Category-based routing**: The `category4S` parameter determines the API endpoint:
   - `POST /api/v1/software/e-permit`
   - `POST /api/v1/software/digitalized-tracking-system`
   - `POST /api/v1/software/vr-training`

### Service Methods

#### pushSoftware()
```typescript
async pushSoftware<TSource>(
  source: TSource,
  mapper: McpSoftwareMapper<TSource>,
  category4S: CicSoftwareCategory,
): Promise<void>
```
- Calls `POST /api/v1/software/{category4S}`
- Accepts array of software objects
- Logs operations grouped by site

#### updateSoftware()
```typescript
async updateSoftware<TSource>(
  source: TSource,
  mapper: McpSoftwareMapper<TSource>,
  category4S: CicSoftwareCategory,
): Promise<void>
```
- Calls `PATCH /api/v1/software/{category4S}/{id}`
- Extracts ID from update object
- Sends only properties (excludes metadata)
- Logs each operation

#### deleteSoftware()
```typescript
async deleteSoftware<TSource>(
  source: TSource,
  mapper: McpSoftwareMapper<TSource>,
  category4S: CicSoftwareCategory,
): Promise<void>
```
- Calls `DELETE /api/v1/software/{category4S}/{id}`
- No request body
- Logs each operation

### Integration with Existing Architecture

✅ **Uses existing `CmpOAuthService`** for OAuth token management and API calls
✅ **Follows existing patterns** from device/alert implementations
✅ **Includes comprehensive logging** via `McpLogService`
✅ **Error handling** with automatic error logging
✅ **Type-safe** with TypeScript interfaces
✅ **Grouped logging by site** for efficiency

## Supported Software Types

### 1. E-Permit (`e-permit`)
Properties: `epermitProperties`
- epermitId, epermitName, epermitUrl
- epermitStatus (1-13, see baseline)
- expirationTime, createTime

### 2. Digitalized Tracking System (`digitalized-tracking-system`)
Properties: `plantToolProperties`
- deviceSn, machineId, machineType, type
- Certificate fields, operator info, dates
- Voltage, status enums per baseline

### 3. VR Training (`vr-training`)
Properties: `trainingProperties` (structure to be defined)

## Usage Example

```typescript
// 1. Create a mapper
class EPermitMapper implements McpSoftwareMapper<SourceData> {
  async toCreate(source: SourceData): Promise<McpSoftware[]> {
    return [{
      siteId: source.siteId,
      cicSiteId: source.cicSiteId,
      category4S: CicSoftwareCategory.E_PERMIT,
      epermitProperties: {
        epermitId: source.id,
        epermitName: source.name,
        epermitUrl: source.pdfUrl,
        epermitStatus: source.status,
        expirationTime: source.expiryDate,
        createTime: source.createdAt,
      },
    }];
  }
}

// 2. Use with McpService
await mcpService.pushSoftware(
  sourceData,
  new EPermitMapper(),
  CicSoftwareCategory.E_PERMIT
);
```

## Testing

✅ **Build successful** - No TypeScript errors
✅ **Linting passed** - All ESLint rules satisfied
✅ **Type safety** - Full IntelliSense support for all properties

## Next Steps

To use these APIs:

1. **Create a mapper** for your data source implementing `McpSoftwareMapper<TSource>`
2. **Inject `McpService`** into your service
3. **Call the appropriate method** with your data, mapper, and category
4. **Handle errors** appropriately in your business logic

See `docs/mcp-software-api-usage.md` for detailed examples and best practices.
