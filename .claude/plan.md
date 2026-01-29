# Implementation Plan: Permit Pull Service with Software Fetch Interface

## Overview
Create a new `permit-pull.service.ts` service that implements the `SoftwareFetchService` interface, similar to how `smart-watch-pull.service.ts` implements `DeviceFetchService`. This will enable the Permit module to expose software data through the unified Software API (Software-004 and Software-005 endpoints).

## Context Analysis

### Reference Patterns Identified

1. **SmartWatchPullService Pattern** (src/modules/smart-watches/services/smart-watch-pull.service.ts):
   - Implements `DeviceFetchService` interface
   - Provides `getDevices()` for paginated list queries
   - Provides `getDeviceBySn()` for single device retrieval
   - Uses a mapper class (`SmartWatchDeviceMapper`) to transform entities to MCP format
   - Handles siteId/cicSiteId resolution
   - Uses `PaginationService` for query pagination

2. **SoftwareFetchService Interface** (src/modules/software/software-fetch.service.ts):
   - Requires `getSoftwares(query: QuerySoftwareDto)` method
   - Requires `getSoftwareById(id: string)` method
   - Returns `McpSoftware[]` objects
   - Uses pagination structure: `{ totalCount, pageNum, pageSize, list }`

3. **Permit Entity** (src/modules/permit/entities/permit.entity.ts):
   - Primary key: `id` (number, auto-increment)
   - Business key: `pId` (string)
   - Has `company_code` field for site mapping
   - Includes status, timestamps, form data, zones, etc.

4. **SmartWatchDeviceMapper Pattern** (src/modules/smart-watches/mappers/smart-watch-device.mapper.ts):
   - Implements `McpDeviceMapper<T>` interface
   - Provides `toCreate()`, `toUpdate()`, `toDelete()` methods
   - Uses `CompanyService` to resolve company_code to cicSiteId
   - Transforms domain entities to MCP format

### Key Requirements

- **Software Category**: `CicSoftwareCategory.E_PERMIT` (from software-category.enum.ts)
- **Query DTO**: `QuerySoftwareDto` extends `QueryWithSiteIdAndTimeAndPaginationDto`
  - Optional: `siteId`, `cicSiteId`, `startTime`, `endTime`
  - Required: `pageNum`, `pageSize`
- **Response Format**: `McpSoftware` with `epermitProperties: EPermitProperties`
- **EPermitProperties Fields** (from mcp-software.interface.ts):
  - `epermitId: string` (maps to Permit.pId)
  - `epermitName: string` (maps to Permit.name)
  - `epermitUrl: string` (needs to be constructed or from Permit.file_url)
  - `epermitStatus: EPermitStatus` (maps from Permit.status)
  - `expirationTime: string` (ISO 8601 from Permit.valid_end_time)
  - `createTime: string` (ISO 8601 from Permit.created_at)

## Implementation Steps

### Step 1: Create Permit Software Mapper Interface
**File**: `src/modules/permit/interfaces/permit-software-mapper.interface.ts`

Create a mapper interface similar to `McpDeviceMapper` but for software:

```typescript
export interface McpSoftwareMapper<T> {
  toCreate(source: T): Promise<McpSoftware[]>;
  toUpdate(source: T): Promise<McpSoftwareUpdate[]>;
  toDelete(source: T): Promise<McpSoftwareDelete[]>;
}
```

**Why**: Establishes type-safe contract for permit-to-software transformations.

---

### Step 2: Create Permit Software Mapper Implementation
**File**: `src/modules/permit/mappers/permit-software.mapper.ts`

Implement the mapper class that transforms Permit entities to McpSoftware format:

```typescript
@Injectable()
export class PermitSoftwareMapper implements McpSoftwareMapper<Permit[] | Permit> {
  constructor(private readonly companyService: CompanyService) {}

  async toCreate(source: Permit[] | Permit): Promise<McpSoftware[]> {
    // Transform Permit entities to McpSoftware with epermitProperties
    // - Resolve company_code to cicSiteId via CompanyService
    // - Map Permit fields to EPermitProperties
    // - Set category4S = CicSoftwareCategory.E_PERMIT
    // - Format dates to ISO 8601
    // - Construct epermitUrl (possibly from file_url or a generated URL)
  }

  async toUpdate(source: Permit[] | Permit): Promise<McpSoftwareUpdate[]> {
    // Similar to toCreate but includes 'id' field (epermitId)
  }

  async toDelete(source: Permit[] | Permit): Promise<McpSoftwareDelete[]> {
    // Minimal structure: category4S, siteId, cicSiteId, id (epermitId)
  }
}
```

**Key Mapping Logic**:
- `Permit.pId` → `epermitProperties.epermitId`
- `Permit.name` → `epermitProperties.epermitName`
- `Permit.file_url` or constructed URL → `epermitProperties.epermitUrl`
- `Permit.status` → `epermitProperties.epermitStatus` (requires status mapping function)
- `Permit.valid_end_time` → `epermitProperties.expirationTime` (ISO 8601)
- `Permit.created_at` → `epermitProperties.createTime` (ISO 8601)
- `Permit.company_code` → `siteId` and `cicSiteId` via CompanyService

**Dependencies**:
- `CompanyService` for siteId/cicSiteId resolution
- `CicSoftwareCategory.E_PERMIT` enum
- `EPermitStatus` enum mapping function (may need to create)

---

### Step 3: Create Permit Status Mapping Utility
**File**: `src/modules/permit/utils/permit-status.util.ts` (if not exists) or add to existing util

Create a mapping function from `PermitStatus` to `EPermitStatus`:

```typescript
import { PermitStatus } from '../entities/permit.entity';
import { EPermitStatus } from '../../mcp/enums/epermit-status.enum';

export function mapPermitStatusToEPermitStatus(status: PermitStatus): EPermitStatus {
  // Map internal PermitStatus enum to CIC EPermitStatus enum
  // Handle all status cases: OPEN, WORK_STARTED, CLOSED, REJECTED, REVOKED, EXPIRED, DELETED, CANCELLED, EXTENSION
}
```

**Why**: Ensures status values conform to CIC API specification (EPermitStatus enum).

---

### Step 4: Create Permit Pull Service
**File**: `src/modules/permit/services/permit-pull.service.ts`

Implement the service that provides software fetch capabilities:

```typescript
@Injectable()
export class PermitPullService implements SoftwareFetchService {
  private readonly logger = new Logger(PermitPullService.name);

  constructor(
    @InjectModel(Permit)
    private readonly permitRepo: typeof Permit,
    private readonly paginationService: PaginationService,
    private readonly permitSoftwareMapper: PermitSoftwareMapper,
  ) {}

  async getSoftwares(query: QuerySoftwareDto): Promise<{
    totalCount: number;
    pageNum: number;
    pageSize: number;
    list: McpSoftware[];
  }> {
    // 1. Build where clause from query
    //    - Handle siteId/cicSiteId resolution (convert cicSiteId to company_code)
    //    - Handle startTime/endTime filtering on created_at or updated_at
    // 2. Use paginationService.paginateWithDto() or direct findAndCountAll
    // 3. Transform results via permitSoftwareMapper.toCreate()
    // 4. Return pagination result
  }

  async getSoftwareById(id: string): Promise<McpSoftware> {
    // 1. Find permit by pId = id
    // 2. Throw BadRequestException if not found
    // 3. Transform via permitSoftwareMapper.toCreate()
    // 4. Return single McpSoftware
  }
}
```

**Query Logic Details**:
- `query.siteId` → `where: { company_code: query.siteId }`
- `query.cicSiteId` → Convert to company_code via `numberToStringBidirectional()` (from string-hash.util)
- `query.startTime`/`endTime` → Filter on `created_at` or `updated_at` using Sequelize Op.gte/Op.lte
- Pagination: Use `limit`, `offset`, and `order: [['updated_at', 'DESC']]`

**Dependencies**:
- `PaginationService` (from CommonModule - global, no import needed)
- `PermitSoftwareMapper`
- `numberToStringBidirectional` utility

---

### Step 5: Create Mappers Directory
**Directory**: `src/modules/permit/mappers/`

Create the mappers directory to match the pattern from smart-watches module:
```bash
mkdir -p src/modules/permit/mappers
```

This will house the `permit-software.mapper.ts` file.

---

### Step 6: Create Services Directory
**Directory**: `src/modules/permit/services/`

Create the services directory for better organization:
```bash
mkdir -p src/modules/permit/services
```

Move or create `permit-pull.service.ts` here.

---

### Step 7: Update Permit Module Registration
**File**: `src/modules/permit/permit.module.ts`

Register the new service and mapper:

```typescript
@Module({
  imports: [
    SequelizeModule.forFeature([Permit, PermitLog, PermitCategory, PermitUser]),
    // Do NOT import global modules (CommonModule, MessageQueueModule)
  ],
  controllers: [PermitController],
  providers: [
    PermitService,
    PermitPullService,        // Add
    PermitSoftwareMapper,     // Add
  ],
  exports: [
    PermitService,
    PermitPullService,        // Export for use in SoftwareModule
  ],
})
export class PermitModule {}
```

---

### Step 8: Register with Software Module Strategy
**File**: `src/modules/software/software.service.ts` (or wherever the fetcher strategy is configured)

Add the `PermitPullService` to the software fetcher strategy map:

```typescript
this.fetcherMap = {
  [CicSoftwareCategory.E_PERMIT]: permitPullService,
  [CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM]: dtsService,
  // ... other categories
};
```

**Note**: This assumes the Software module uses a strategy pattern similar to DeviceService. If it doesn't exist yet, this step may involve creating that pattern.

---

### Step 9: Write Unit Tests
**File**: `src/modules/permit/services/permit-pull.service.spec.ts`

Create comprehensive unit tests:

```typescript
describe('PermitPullService', () => {
  let service: PermitPullService;
  let permitRepo: typeof Permit;
  let mapper: PermitSoftwareMapper;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PermitPullService,
        {
          provide: getModelToken(Permit),
          useValue: mockPermitRepo,
        },
        {
          provide: PaginationService,
          useValue: mockPaginationService,
        },
        {
          provide: PermitSoftwareMapper,
          useValue: mockMapper,
        },
      ],
    }).compile();

    service = module.get<PermitPullService>(PermitPullService);
  });

  describe('getSoftwares', () => {
    // Test pagination
    // Test siteId filtering
    // Test cicSiteId filtering
    // Test time range filtering
    // Test empty results
  });

  describe('getSoftwareById', () => {
    // Test successful retrieval
    // Test not found scenario
  });
});
```

**File**: `src/modules/permit/mappers/permit-software.mapper.spec.ts`

Test mapper transformations:
- Test toCreate() with single and multiple permits
- Test toUpdate()
- Test toDelete()
- Test company code resolution
- Test date formatting
- Test status mapping

---

## Architecture Decisions

### 1. Directory Structure
Follow the smart-watches pattern for consistency:
```
src/modules/permit/
├── dto/
├── entities/
├── interfaces/           # NEW
│   └── permit-software-mapper.interface.ts
├── mappers/              # NEW
│   └── permit-software.mapper.ts
├── services/             # NEW
│   └── permit-pull.service.ts
├── utils/                # May exist
│   └── permit-status.util.ts
├── permit.controller.ts
├── permit.service.ts
└── permit.module.ts
```

### 2. Status Mapping
Need to verify the mapping between `PermitStatus` and `EPermitStatus` enums. If EPermitStatus doesn't exist, we may need to:
- Check the CIC API specification
- Create the enum in `src/modules/mcp/enums/epermit-status.enum.ts`
- Ensure all Permit statuses have corresponding EPermit statuses

### 3. URL Generation
The `epermitUrl` field requirement needs clarification:
- Option A: Use existing `Permit.file_url` if it contains a valid URL
- Option B: Construct URL using pattern like `${baseUrl}/permits/${pId}/pdf`
- Option C: Use DotAI service pattern from PermitService.getPermitPdf()

**Recommendation**: Check if `file_url` is populated; if yes, use it. Otherwise, construct using environment config base URL.

### 4. Time Filtering
Query can filter by `startTime` and `endTime`. Decision needed on which field to filter:
- `created_at` - When permit was created (matches SmartWatch pattern)
- `updated_at` - When permit was last modified
- `valid_start_time` / `valid_end_time` - Permit validity period

**Recommendation**: Filter on `created_at` for consistency with device modules, unless business requirements specify otherwise.

### 5. Pagination Service Usage
The SmartWatch module uses `PaginationService.paginateWithDto()`. We should follow the same pattern for consistency, passing:
- Model: `Permit`
- Query: `QuerySoftwareDto`
- Additional where clause
- Order: `['updated_at', 'DESC']`
- Cursor field: `'updated_at'`

## Dependencies Required

### New Files to Create
1. `src/modules/permit/interfaces/permit-software-mapper.interface.ts`
2. `src/modules/permit/mappers/permit-software.mapper.ts`
3. `src/modules/permit/services/permit-pull.service.ts`
4. `src/modules/permit/utils/permit-status.util.ts` (if not exists)
5. `src/modules/permit/services/permit-pull.service.spec.ts`
6. `src/modules/permit/mappers/permit-software.mapper.spec.ts`

### Existing Files to Verify/Check
1. `src/modules/mcp/enums/epermit-status.enum.ts` - May need to create
2. `src/modules/software/software.service.ts` - To add strategy registration

### Module Dependencies
- `@nestjs/common` - Already imported
- `@nestjs/sequelize` - Already imported
- `PaginationService` from CommonModule (global)
- `CompanyService` from CompanyModule (may need to export)
- Sequelize `Op` for query operators

## Testing Strategy

### Unit Tests
1. **PermitPullService**:
   - Test `getSoftwares()` with various query combinations
   - Test `getSoftwareById()` success and failure cases
   - Mock all dependencies (repo, pagination, mapper)

2. **PermitSoftwareMapper**:
   - Test entity-to-MCP transformations
   - Test array and single entity handling
   - Test company code resolution
   - Test date formatting (ISO 8601)
   - Test status mapping

3. **Status Mapping Utility**:
   - Test all PermitStatus enum values
   - Ensure no unmapped statuses

### Integration Tests (Optional but Recommended)
1. End-to-end test with real database
2. Test pagination across multiple pages
3. Test time range filtering edge cases
4. Test company code resolution with real CompanyService

## Risk Assessment

### Low Risk
- Creating new service and mapper files (additive changes)
- Following established patterns from smart-watches module
- Using existing interfaces and utilities

### Medium Risk
- Status enum mapping - need to verify EPermitStatus enum exists
- URL generation logic - need to clarify requirements
- CompanyService export - may need module updates

### High Risk
- None identified

## Definition of Done

- [ ] `permit-software.mapper.ts` created with toCreate/toUpdate/toDelete methods
- [ ] `permit-pull.service.ts` created implementing SoftwareFetchService
- [ ] Status mapping utility created/verified
- [ ] Mapper unit tests written and passing
- [ ] Service unit tests written and passing
- [ ] PermitModule updated to register new providers
- [ ] Services and mappers directories created
- [ ] All TypeScript compilation errors resolved
- [ ] All existing tests still pass
- [ ] Code follows NestJS and Sequelize patterns from CLAUDE.md
- [ ] No global modules imported in PermitModule
- [ ] CompanyService properly injected in mapper
- [ ] EPermitStatus enum verified/created

## Notes for Implementation

1. **Check EPermitStatus Enum First**: Before writing the mapper, verify that `src/modules/mcp/enums/epermit-status.enum.ts` exists. If not, check the CIC API docs and create it.

2. **CompanyService Export**: Verify that `CompanyService` is exported from `CompanyModule` so it can be injected into `PermitSoftwareMapper`.

3. **PaginationService Pattern**: Use the exact pattern from SmartWatchPullService for consistency:
   ```typescript
   const pagination = await this.paginationService.paginateWithDto<Permit>(
     this.permitRepo,
     query,
     additionalWhere,
     ['updated_at', 'DESC'],
     'updated_at',
   );
   ```

4. **Error Handling**: Follow the pattern from SmartWatchPullService.getDeviceBySn() - throw `BadRequestException` when permit not found.

5. **Logger Usage**: Add logger for debugging, similar to SmartWatchPullService pattern.

6. **Date Formatting**: Use `.toISOString()` for date fields to match ISO 8601 format requirements.

7. **Array Handling**: Follow the mapper pattern of accepting both single entities and arrays, normalizing to arrays internally.

## Estimated Complexity

- **Mapper Implementation**: Medium (requires company resolution and status mapping)
- **Service Implementation**: Low (straightforward CRUD with pagination)
- **Testing**: Medium (comprehensive test coverage needed)
- **Integration**: Low (following established patterns)

**Total Effort**: ~4-6 hours for a developer familiar with the codebase

## Questions to Resolve Before Implementation

1. Does `EPermitStatus` enum exist? If not, what are the valid status values per CIC spec?
2. What is the correct URL pattern for `epermitUrl`? Use `file_url` or construct dynamically?
3. Should time filtering use `created_at`, `updated_at`, or `valid_start_time`/`valid_end_time`?
4. Is `CompanyService` already exported from `CompanyModule`?
5. Does the Software module already have a fetcher strategy pattern, or does that need to be created?
