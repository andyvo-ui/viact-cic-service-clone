# MCP Software API Usage Guide

This guide demonstrates how to use the MCP Software APIs to manage software data (e-permits, digitalized tracking systems, VR training) following the CIC SSSS API Framework Baseline v0.12.

## Overview

The MCP Software API provides a generic interface to manage different types of software data:
- **E-Permit**: Electronic permits for hot works, confined spaces, etc.
- **Digitalized Tracking System**: Plant and tool tracking with machine data
- **VR Training**: Virtual reality training records

## Architecture

### Components

1. **Software Category Enum** (`CicSoftwareCategory`)
   - Defines supported software types

2. **Data Interfaces**
   - `McpSoftware`: For creating software (POST)
   - `McpSoftwareUpdate`: For updating software (PATCH)
   - `McpSoftwareDelete`: For deleting software (DELETE)

3. **Mapper Interface** (`McpSoftwareMapper<TSource>`)
   - Transforms source data to API format
   - Required method: `toCreate()`
   - Optional methods: `toUpdate()`, `toDelete()`

4. **Service Methods** (`McpService`)
   - `pushSoftware()`: Create software records
   - `updateSoftware()`: Update software records
   - `deleteSoftware()`: Delete software records

## Implementation Examples

### Example 1: E-Permit Mapper

```typescript
import { Injectable } from '@nestjs/common';
import {
  McpSoftware,
  McpSoftwareUpdate,
  McpSoftwareDelete,
  EPermitProperties,
} from '../interfaces/mcp-software.interface';
import { McpSoftwareMapper } from '../interfaces/mcp-software-mapper.interface';
import { CicSoftwareCategory } from '../enums/software-category.enum';

// Your source data type
interface PermitSourceData {
  permits: Array<{
    id: string;
    name: string;
    pdfUrl: string;
    status: number;
    expiryDate: string;
    createdAt: string;
    siteId: string;
    cicSiteId: number;
  }>;
}

@Injectable()
export class EPermitMapper implements McpSoftwareMapper<PermitSourceData> {
  async toCreate(source: PermitSourceData): Promise<McpSoftware[]> {
    return source.permits.map((permit) => ({
      siteId: permit.siteId,
      cicSiteId: permit.cicSiteId,
      category4S: CicSoftwareCategory.E_PERMIT,
      epermitProperties: {
        epermitId: permit.id,
        epermitName: permit.name,
        epermitUrl: permit.pdfUrl,
        epermitStatus: permit.status,
        expirationTime: permit.expiryDate,
        createTime: permit.createdAt,
      } as EPermitProperties,
    }));
  }

  async toUpdate(source: PermitSourceData): Promise<McpSoftwareUpdate[]> {
    return source.permits.map((permit) => ({
      id: permit.id, // epermitId used in URL path
      siteId: permit.siteId,
      cicSiteId: permit.cicSiteId,
      category4S: CicSoftwareCategory.E_PERMIT,
      epermitProperties: {
        epermitName: permit.name,
        epermitUrl: permit.pdfUrl,
        epermitStatus: permit.status,
        expirationTime: permit.expiryDate,
        createTime: permit.createdAt,
      } as Partial<EPermitProperties>,
    }));
  }

  async toDelete(source: PermitSourceData): Promise<McpSoftwareDelete[]> {
    return source.permits.map((permit) => ({
      id: permit.id, // epermitId used in URL path
      siteId: permit.siteId,
      cicSiteId: permit.cicSiteId,
      category4S: CicSoftwareCategory.E_PERMIT,
    }));
  }
}
```

### Example 2: Digitalized Tracking System (Plant/Tool) Mapper

```typescript
import { Injectable } from '@nestjs/common';
import {
  McpSoftware,
  McpSoftwareUpdate,
  McpSoftwareDelete,
  PlantToolProperties,
} from '../interfaces/mcp-software.interface';
import { McpSoftwareMapper } from '../interfaces/mcp-software-mapper.interface';
import { CicSoftwareCategory } from '../enums/software-category.enum';

interface MachineSourceData {
  machines: Array<{
    machineId: string;
    deviceSn: string;
    machineType: number;
    type: number;
    operators?: string;
    siteId: string;
    cicSiteId?: number;
    // ... other fields
  }>;
}

@Injectable()
export class PlantToolMapper implements McpSoftwareMapper<MachineSourceData> {
  async toCreate(source: MachineSourceData): Promise<McpSoftware[]> {
    return source.machines.map((machine) => ({
      siteId: machine.siteId,
      cicSiteId: machine.cicSiteId,
      category4S: CicSoftwareCategory.DIGITALIZED_TRACKING_SYSTEM,
      plantToolProperties: {
        deviceSn: machine.deviceSn,
        machineId: machine.machineId,
        machineType: machine.machineType,
        type: machine.type,
        operators: machine.operators,
        // ... other properties
      } as PlantToolProperties,
    }));
  }

  async toUpdate(source: MachineSourceData): Promise<McpSoftwareUpdate[]> {
    return source.machines.map((machine) => ({
      id: machine.machineId, // machineId used in URL path
      siteId: machine.siteId,
      cicSiteId: machine.cicSiteId,
      category4S: CicSoftwareCategory.DIGITALIZED_TRACKING_SYSTEM,
      plantToolProperties: {
        machineType: machine.machineType,
        operators: machine.operators,
        // Only include fields to update
      } as Partial<PlantToolProperties>,
    }));
  }

  async toDelete(source: MachineSourceData): Promise<McpSoftwareDelete[]> {
    return source.machines.map((machine) => ({
      id: machine.machineId, // machineId used in URL path
      siteId: machine.siteId,
      category4S: CicSoftwareCategory.DIGITALIZED_TRACKING_SYSTEM,
    }));
  }
}
```

### Example 3: Using the Mappers with McpService

```typescript
import { Injectable } from '@nestjs/common';
import { McpService } from '../services/mcp.service';
import { EPermitMapper } from '../mappers/e-permit.mapper';
import { PlantToolMapper } from '../mappers/plant-tool.mapper';
import { CicSoftwareCategory } from '../enums/software-category.enum';

@Injectable()
export class PermitSyncService {
  constructor(
    private readonly mcpService: McpService,
    private readonly ePermitMapper: EPermitMapper,
  ) {}

  async syncPermits(sourceData: PermitSourceData): Promise<void> {
    // Create new permits
    await this.mcpService.pushSoftware(
      sourceData,
      this.ePermitMapper,
      CicSoftwareCategory.E_PERMIT,
    );
  }

  async updatePermits(sourceData: PermitSourceData): Promise<void> {
    // Update existing permits
    await this.mcpService.updateSoftware(
      sourceData,
      this.ePermitMapper,
      CicSoftwareCategory.E_PERMIT,
    );
  }

  async deletePermits(sourceData: PermitSourceData): Promise<void> {
    // Delete permits
    await this.mcpService.deleteSoftware(
      sourceData,
      this.ePermitMapper,
      CicSoftwareCategory.E_PERMIT,
    );
  }
}
```

## API Endpoints Called

### POST - Create Software
- **Endpoint**: `POST /api/v1/software/{category4S}`
- **Body**: Array of software objects
- **Example**: `POST /api/v1/software/e-permit`

```json
[
  {
    "siteId": "1693279120646",
    "cicSiteId": 4338493849,
    "epermitProperties": {
      "epermitId": "8403438443",
      "epermitName": "Hot Works Permit",
      "epermitUrl": "https://example.com/permit.pdf",
      "epermitStatus": 1,
      "expirationTime": "2025-01-10T00:00:01+08:00",
      "createTime": "2025-01-16T09:00:01+08:00"
    }
  }
]
```

### PATCH - Update Software
- **Endpoint**: `PATCH /api/v1/software/{category4S}/{id}`
- **Body**: Single software object (without id in body)
- **Example**: `PATCH /api/v1/software/e-permit/8403438443`

```json
{
  "siteId": "1693279120646",
  "cicSiteId": 4338493849,
  "epermitProperties": {
    "epermitName": "Updated Hot Works Permit",
    "epermitStatus": 3
  }
}
```

### DELETE - Delete Software
- **Endpoint**: `DELETE /api/v1/software/{category4S}/{id}`
- **Body**: None
- **Example**: `DELETE /api/v1/software/e-permit/8403438443`

## Logging

All operations are automatically logged with:
- Timestamp
- Action (CREATE, UPDATE, DELETE)
- Resource type (SOFTWARE)
- Category4S (e-permit, digitalized-tracking-system, etc.)
- Site information
- Status (SUCCESS or ERROR)
- Full payload for debugging

Logs are grouped by site for efficient batch logging.

## Error Handling

All methods throw errors on failure, allowing you to handle them at the service level:

```typescript
try {
  await this.mcpService.pushSoftware(
    sourceData,
    this.mapper,
    CicSoftwareCategory.E_PERMIT,
  );
} catch (error) {
  this.logger.error(`Failed to push permits: ${error.message}`);
  // Error is already logged via McpLogService
  // Handle error appropriately (retry, notify, etc.)
}
```

## Best Practices

1. **Implement mappers as separate classes** for better testability and reusability
2. **Use type-specific properties interfaces** (EPermitProperties, PlantToolProperties) for type safety
3. **Make update methods return only changed fields** to minimize payload size
4. **Validate data before mapping** to ensure API requirements are met
5. **Handle errors at the service level** for proper error recovery and logging
6. **Batch operations when possible** by including multiple items in the source data array

## Testing

Example unit test for a mapper:

```typescript
describe('EPermitMapper', () => {
  let mapper: EPermitMapper;

  beforeEach(() => {
    mapper = new EPermitMapper();
  });

  describe('toCreate', () => {
    it('should map source data to MCP software format', async () => {
      const sourceData: PermitSourceData = {
        permits: [
          {
            id: 'P001',
            name: 'Test Permit',
            pdfUrl: 'https://example.com/test.pdf',
            status: 1,
            expiryDate: '2025-12-31T23:59:59+08:00',
            createdAt: '2025-01-01T00:00:00+08:00',
            siteId: 'SITE001',
            cicSiteId: 12345,
          },
        ],
      };

      const result = await mapper.toCreate(sourceData);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        siteId: 'SITE001',
        cicSiteId: 12345,
        category4S: CicSoftwareCategory.E_PERMIT,
        epermitProperties: {
          epermitId: 'P001',
          epermitName: 'Test Permit',
        },
      });
    });
  });
});
```

## Migration from Existing Systems

If you're migrating from an existing permit or tool tracking system:

1. Create a mapper that implements `McpSoftwareMapper<YourDataType>`
2. Map your existing data fields to the appropriate properties object (epermitProperties, plantToolProperties)
3. Ensure date/time fields are in ISO 8601 format
4. Use the appropriate software category enum value
5. Test with a small batch first before full migration
