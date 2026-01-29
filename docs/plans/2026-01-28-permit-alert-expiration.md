# Permit Expiration Alert Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement `handleAlertCreate` in PermitPushService to push expiration alerts to the MCP API when permits expire.

**Architecture:** Follows the existing alert pattern from smart-watches/smart-locks modules. Creates a PermitAlertMapper to transform PermitLog entities into McpAlert format, then uses McpService.pushAlerts() to send to CMP API. Alert Type "EXPIRATION" triggers when PermitLog.type === EXPIRED.

**Tech Stack:** NestJS, Sequelize, RabbitMQ, TypeScript

---

## Task 1: Define Permit Alert Type Constants

**Files:**
- Create: `src/modules/permit/constants/alert-type.constant.ts`

**Step 1: Write the failing test**

Create test file: `src/modules/permit/constants/alert-type.constant.spec.ts`

```typescript
import { PermitAlertType } from './alert-type.constant';

describe('PermitAlertType', () => {
  it('should define EXPIRATION as 1', () => {
    expect(PermitAlertType.EXPIRATION).toBe(1);
  });

  it('should define STATUS_CHANGE as 2', () => {
    expect(PermitAlertType.STATUS_CHANGE).toBe(2);
  });

  it('should define OTHERS as 9', () => {
    expect(PermitAlertType.OTHERS).toBe(9);
  });

  it('should have exactly 3 alert types', () => {
    const types = Object.keys(PermitAlertType).filter(key => isNaN(Number(key)));
    expect(types.length).toBe(3);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `pnpm test -- src/modules/permit/constants/alert-type.constant.spec.ts`

Expected: FAIL with "Cannot find module './alert-type.constant'"

**Step 3: Write minimal implementation**

Create: `src/modules/permit/constants/alert-type.constant.ts`

```typescript
/**
 * Permit Alert Types for CIC MCP Integration
 *
 * Maps permit lifecycle events to standardized alert type codes.
 * These codes are sent to the MCP API in the alertType field.
 */
export enum PermitAlertType {
  /**
   * Permit has expired (valid_end_time passed)
   * Alert Level: CRITICAL (2)
   */
  EXPIRATION = 1,

  /**
   * Permit status changed (e.g., active → suspended)
   * Alert Level: MAJOR (1)
   */
  STATUS_CHANGE = 2,

  /**
   * Other permit events not covered by specific types
   * Alert Level: NOTIFICATION (0)
   */
  OTHERS = 9,
}
```

**Step 4: Run test to verify it passes**

Run: `pnpm test -- src/modules/permit/constants/alert-type.constant.spec.ts`

Expected: PASS with "Tests: 4 passed, 4 total"

**Step 5: Commit**

```bash
git add src/modules/permit/constants/
git commit -m "feat(permit): add alert type constants for expiration and status change"
```

---

## Task 2: Create Permit Alert Mapper - Test Suite

**Files:**
- Create: `src/modules/permit/mappers/permit-alert.mapper.spec.ts`

**Step 1: Write the failing test suite**

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { PermitAlertMapper } from './permit-alert.mapper';
import { CompanyService } from '../../../common/services/company.service';
import { PermitLogTypes } from '../entities/permit_log.entity';
import { PermitStatus } from '../entities/permit.entity';
import { AlertLevel } from '../../mcp/enums/alert-level.enum';
import { AlertStatus } from '../../mcp/enums/alert-status.enum';
import { CicSoftwareCategory } from '../../mcp/enums/software-category.enum';
import { PermitAlertType } from '../constants/alert-type.constant';

describe('PermitAlertMapper', () => {
  let mapper: PermitAlertMapper;
  let companyService: jest.Mocked<CompanyService>;

  const mockPermitLog = {
    id: 'log-123',
    permit_id: 456,
    type: PermitLogTypes.EXPIRED,
    log: {},
    created_by_id: 'user-1',
    created_by_email: 'test@example.com',
    created_by_name: 'Test User',
    timestamps: 1706400000, // 2024-01-28 00:00:00
    permit: {
      id: 456,
      pId: 'PERMIT-001',
      company_code: 'SITE-123',
      valid_start_time: new Date('2024-01-01'),
      valid_end_time: new Date('2024-01-27'),
      status: PermitStatus.EXPIRED,
      name: 'Test Permit',
      address: '123 Test St',
      created_at: new Date('2024-01-01'),
      updated_at: new Date('2024-01-27'),
    },
  };

  beforeEach(async () => {
    const mockCompanyService = {
      findAndMapCompanyCodeWithCicSiteId: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PermitAlertMapper,
        {
          provide: CompanyService,
          useValue: mockCompanyService,
        },
      ],
    }).compile();

    mapper = module.get<PermitAlertMapper>(PermitAlertMapper);
    companyService = module.get(CompanyService);
  });

  describe('toAlert', () => {
    it('should map single PermitLog to McpAlert array', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-123': { siteId: 'SITE-123', cicSiteId: 789 },
      });

      const result = await mapper.toAlert(mockPermitLog);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        category4S: CicSoftwareCategory.E_PERMIT,
        siteId: 'SITE-123',
        cicSiteId: 789,
        deviceSn: 'PERMIT-001',
      });
      expect(result[0].pushAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    });

    it('should map array of PermitLogs to McpAlert array', async () => {
      const logs = [mockPermitLog, { ...mockPermitLog, id: 'log-456' }];
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        'SITE-123': { siteId: 'SITE-123', cicSiteId: 789 },
      });

      const result = await mapper.toAlert(logs);

      expect(result).toHaveLength(2);
      expect(result[0].alertProperties.alertId).toBe('log-123');
      expect(result[1].alertProperties.alertId).toBe('log-456');
    });

    it('should use company_code as siteId when mapping not found', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(mockPermitLog);

      expect(result[0].siteId).toBe('SITE-123');
      expect(result[0].cicSiteId).toBeUndefined();
    });

    it('should set EXPIRATION alert type for EXPIRED log type', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(mockPermitLog);

      expect(result[0].alertProperties.alertType).toBe(
        PermitAlertType.EXPIRATION.toString(),
      );
    });

    it('should set CRITICAL alert level for EXPIRED log type', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(mockPermitLog);

      expect(result[0].alertProperties.alertLevel).toBe(AlertLevel.CRITICAL);
    });

    it('should set STATUS_CHANGE alert type for STATUS_CHANGED log type', async () => {
      const statusLog = {
        ...mockPermitLog,
        type: PermitLogTypes.STATUS_CHANGED,
      };
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(statusLog);

      expect(result[0].alertProperties.alertType).toBe(
        PermitAlertType.STATUS_CHANGE.toString(),
      );
    });

    it('should set MAJOR alert level for STATUS_CHANGED log type', async () => {
      const statusLog = {
        ...mockPermitLog,
        type: PermitLogTypes.STATUS_CHANGED,
      };
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(statusLog);

      expect(result[0].alertProperties.alertLevel).toBe(AlertLevel.MAJOR);
    });

    it('should set UNPROCESSED alert status', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(mockPermitLog);

      expect(result[0].alertProperties.alertStatus).toBe(
        AlertStatus.UNPROCESSED,
      );
    });

    it('should convert timestamps from seconds to ISO string', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(mockPermitLog);

      expect(result[0].alertProperties.alertTime).toBe(
        '2024-01-28T00:00:00.000Z',
      );
    });

    it('should include multi-language alert message', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(mockPermitLog);

      expect(result[0].alertProperties.alertMessage).toHaveProperty('en-HK');
      expect(result[0].alertProperties.alertMessage).toHaveProperty('zh-HK');
      expect(result[0].alertProperties.alertMessage).toHaveProperty('zh-CN');
      expect(result[0].alertProperties.alertMessage['en-HK']).toContain(
        'expired',
      );
    });

    it('should include additionalProperties with expiration time', async () => {
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toAlert(mockPermitLog);

      expect(result[0].additionalProperties).toMatchObject({
        expirationTime: '2024-01-27T00:00:00.000Z',
        permitStatus: PermitStatus.EXPIRED,
      });
    });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `pnpm test -- src/modules/permit/mappers/permit-alert.mapper.spec.ts`

Expected: FAIL with "Cannot find module './permit-alert.mapper'"

**Step 3: Commit test skeleton**

```bash
git add src/modules/permit/mappers/permit-alert.mapper.spec.ts
git commit -m "test(permit): add test suite for PermitAlertMapper"
```

---

## Task 3: Create Permit Alert Mapper - Implementation

**Files:**
- Create: `src/modules/permit/mappers/permit-alert.mapper.ts`
- Modify: `src/modules/permit/util.ts` (verify getPermitAlertMessage exists)

**Step 1: Verify getPermitAlertMessage utility exists**

Read: `src/modules/permit/util.ts`

Expected: Function `getPermitAlertMessage(permitLog: PermitLog)` that returns multi-language messages

**Step 2: Write minimal implementation**

Create: `src/modules/permit/mappers/permit-alert.mapper.ts`

```typescript
import { Injectable } from '@nestjs/common';
import * as moment from 'moment';
import { McpAlertMapper } from '../../mcp/interfaces/mcp-alert-mapper.interface';
import type { McpAlert } from '../../mcp/interfaces/mcp-alert.interface';
import { AlertLevel } from '../../mcp/enums/alert-level.enum';
import { AlertStatus } from '../../mcp/enums/alert-status.enum';
import { CicSoftwareCategory } from '../../mcp/enums/software-category.enum';
import { CompanyService } from '../../../common/services/company.service';
import { PermitLog, PermitLogTypes } from '../entities/permit_log.entity';
import { PermitAlertType } from '../constants/alert-type.constant';
import { getPermitAlertMessage } from '../util';

/**
 * PermitAlertMapper transforms PermitLog entities into McpAlert format
 *
 * Handles alert creation for:
 * - Permit expiration (EXPIRED log type) → EXPIRATION alert type, CRITICAL level
 * - Status changes (STATUS_CHANGED log type) → STATUS_CHANGE alert type, MAJOR level
 * - Other events → OTHERS alert type, NOTIFICATION level
 *
 * Uses CompanyService to resolve company codes to CIC site IDs.
 * Permits are categorized as SOFTWARE (E_PERMIT), not devices.
 */
@Injectable()
export class PermitAlertMapper implements McpAlertMapper<PermitLog[] | PermitLog> {
  constructor(private readonly companyService: CompanyService) {}

  /**
   * Transform PermitLog(s) to McpAlert array
   *
   * @param source Single PermitLog or array of PermitLogs
   * @returns Promise<McpAlert[]> - Array of formatted alerts for MCP API
   */
  async toAlert(source: PermitLog[] | PermitLog): Promise<McpAlert[]> {
    const logs = Array.isArray(source) ? source : [source];

    // Resolve all company codes to CIC site IDs in batch
    const companyCodes = logs
      .map((log) => log.permit?.company_code)
      .filter(Boolean) as string[];

    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );

    return logs.map((log) =>
      this.mapLogToAlert(log, companyMapping[log.permit?.company_code]),
    );
  }

  /**
   * Map single PermitLog to McpAlert
   *
   * @param log PermitLog entity with related Permit entity
   * @param mapping Company code to CIC site ID mapping
   * @returns McpAlert formatted for MCP API
   */
  private mapLogToAlert(
    log: PermitLog,
    mapping?: { siteId: string; cicSiteId?: number },
  ): McpAlert {
    const permit = log.permit!;

    return {
      category4S: CicSoftwareCategory.E_PERMIT, // Permits are software, not devices
      siteId: mapping?.siteId || permit.company_code,
      cicSiteId: mapping?.cicSiteId,
      deviceSn: permit.pId, // Use permit ID as device identifier
      pushAt: new Date().toISOString(),
      alertProperties: {
        alertId: log.id,
        alertType: this.getAlertType(log.type).toString(),
        alertLevel: this.getAlertLevel(log.type),
        alertStatus: AlertStatus.UNPROCESSED,
        alertMessage: getPermitAlertMessage(log),
        alertTime: moment(log.timestamps * 1000).toISOString(), // Convert seconds to ms
      },
      additionalProperties: {
        expirationTime: permit.valid_end_time?.toISOString(),
        permitStatus: permit.status,
      },
    };
  }

  /**
   * Map PermitLog type to CIC alert type code
   *
   * @param logType PermitLogTypes enum value
   * @returns PermitAlertType enum value
   */
  private getAlertType(logType: PermitLogTypes): PermitAlertType {
    switch (logType) {
      case PermitLogTypes.EXPIRED:
        return PermitAlertType.EXPIRATION;
      case PermitLogTypes.STATUS_CHANGED:
        return PermitAlertType.STATUS_CHANGE;
      default:
        return PermitAlertType.OTHERS;
    }
  }

  /**
   * Map PermitLog type to CIC alert level
   *
   * @param logType PermitLogTypes enum value
   * @returns AlertLevel enum value (0=Notification, 1=Major, 2=Critical)
   */
  private getAlertLevel(logType: PermitLogTypes): AlertLevel {
    switch (logType) {
      case PermitLogTypes.EXPIRED:
        return AlertLevel.CRITICAL; // Expired permits are critical
      case PermitLogTypes.STATUS_CHANGED:
        return AlertLevel.MAJOR; // Status changes are major
      default:
        return AlertLevel.NOTIFICATION; // Everything else is notification
    }
  }
}
```

**Step 3: Run tests to verify they pass**

Run: `pnpm test -- src/modules/permit/mappers/permit-alert.mapper.spec.ts`

Expected: PASS with "Tests: 14 passed, 14 total"

**Step 4: Commit implementation**

```bash
git add src/modules/permit/mappers/permit-alert.mapper.ts
git commit -m "feat(permit): implement PermitAlertMapper for expiration alerts"
```

---

## Task 4: Update PermitPushService - Test Suite

**Files:**
- Create: `src/modules/permit/services/permit-push.service.spec.ts` (if doesn't exist)
- Or Modify: Add handleAlertCreate tests to existing spec file

**Step 1: Write failing tests for handleAlertCreate**

Create or modify: `src/modules/permit/services/permit-push.service.spec.ts`

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { PermitPushService } from './permit-push.service';
import { McpService } from '../../mcp/services/mcp.service';
import { PermitSoftwareMapper } from '../mappers/permit-software.mapper';
import { PermitAlertMapper } from '../mappers/permit-alert.mapper';
import { PermitLogTypes } from '../entities/permit_log.entity';
import { PermitStatus } from '../entities/permit.entity';

describe('PermitPushService - handleAlertCreate', () => {
  let service: PermitPushService;
  let mcpService: jest.Mocked<McpService>;
  let alertMapper: jest.Mocked<PermitAlertMapper>;
  let messageQueueService: any;

  const mockPermitLog = {
    id: 'log-123',
    permit_id: 456,
    type: PermitLogTypes.EXPIRED,
    log: {},
    created_by_id: 'user-1',
    created_by_email: 'test@example.com',
    created_by_name: 'Test User',
    timestamps: 1706400000,
    permit: {
      id: 456,
      pId: 'PERMIT-001',
      company_code: 'SITE-123',
      valid_start_time: new Date('2024-01-01'),
      valid_end_time: new Date('2024-01-27'),
      status: PermitStatus.EXPIRED,
      name: 'Test Permit',
      address: '123 Test St',
      created_at: new Date('2024-01-01'),
      updated_at: new Date('2024-01-27'),
    },
  };

  beforeEach(async () => {
    const mockMcpService = {
      pushAlerts: jest.fn().mockResolvedValue(undefined),
    };

    const mockAlertMapper = {
      toAlert: jest.fn(),
    };

    const mockMessageQueueService = {
      subscribe: jest.fn(),
      getQueueName: jest.fn((key: string) => `test.${key}`),
    };

    const mockConfigService = {
      get: jest.fn((key: string) => {
        if (key === 'rabbitmq.routingKey.permit') {
          return {
            alert_created: 'permit.alerts.created',
            alert_updated: 'permit.alerts.updated',
            software_created: 'permit.softwares.created',
            software_updated: 'permit.softwares.updated',
            software_deleted: 'permit.softwares.deleted',
          };
        }
        return undefined;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PermitPushService,
        {
          provide: McpService,
          useValue: mockMcpService,
        },
        {
          provide: PermitSoftwareMapper,
          useValue: {},
        },
        {
          provide: PermitAlertMapper,
          useValue: mockAlertMapper,
        },
        {
          provide: 'IMessageQueueService',
          useValue: mockMessageQueueService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<PermitPushService>(PermitPushService);
    mcpService = module.get(McpService);
    alertMapper = module.get(PermitAlertMapper);
    messageQueueService = module.get('IMessageQueueService');
  });

  describe('handleAlertCreate', () => {
    it('should process single PermitLog and call pushAlerts', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([mockPermitLog])),
      };

      await service.handleAlertCreate(message);

      expect(mcpService.pushAlerts).toHaveBeenCalledWith(
        [mockPermitLog],
        alertMapper,
      );
      expect(mcpService.pushAlerts).toHaveBeenCalledTimes(1);
    });

    it('should process multiple PermitLogs', async () => {
      const logs = [mockPermitLog, { ...mockPermitLog, id: 'log-456' }];
      const message = {
        content: Buffer.from(JSON.stringify(logs)),
      };

      await service.handleAlertCreate(message);

      expect(mcpService.pushAlerts).toHaveBeenCalledWith(logs, alertMapper);
    });

    it('should return early if content array is empty', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
      };

      await service.handleAlertCreate(message);

      expect(mcpService.pushAlerts).not.toHaveBeenCalled();
    });

    it('should log success with permit IDs', async () => {
      const logSpy = jest.spyOn(service['logger'], 'log');
      const message = {
        content: Buffer.from(JSON.stringify([mockPermitLog])),
      };

      await service.handleAlertCreate(message);

      expect(logSpy).toHaveBeenCalledWith(
        expect.stringContaining('handleAlertCreate successfully'),
      );
      expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('log-123'));
    });

    it('should throw error and log on parsing failure', async () => {
      const errorSpy = jest.spyOn(service['logger'], 'error');
      const message = {
        content: Buffer.from('invalid json'),
      };

      await expect(service.handleAlertCreate(message)).rejects.toThrow();

      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('Error handleAlertCreate'),
      );
      expect(mcpService.pushAlerts).not.toHaveBeenCalled();
    });

    it('should throw error and log on pushAlerts failure', async () => {
      const errorSpy = jest.spyOn(service['logger'], 'error');
      const testError = new Error('MCP API error');
      mcpService.pushAlerts.mockRejectedValueOnce(testError);

      const message = {
        content: Buffer.from(JSON.stringify([mockPermitLog])),
      };

      await expect(service.handleAlertCreate(message)).rejects.toThrow(
        'MCP API error',
      );

      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('Error handleAlertCreate: MCP API error'),
      );
    });
  });
});
```

**Step 2: Run tests to verify they fail**

Run: `pnpm test -- src/modules/permit/services/permit-push.service.spec.ts`

Expected: FAIL - Tests fail because handleAlertCreate still throws "not implemented" error

**Step 3: Commit test suite**

```bash
git add src/modules/permit/services/permit-push.service.spec.ts
git commit -m "test(permit): add tests for PermitPushService.handleAlertCreate"
```

---

## Task 5: Implement handleAlertCreate in PermitPushService

**Files:**
- Modify: `src/modules/permit/services/permit-push.service.ts:26-37,156-166` (constructor and handleAlertCreate)

**Step 1: Add PermitAlertMapper to constructor**

Modify: `src/modules/permit/services/permit-push.service.ts:26-37`

```typescript
constructor(
  @Inject('IMessageQueueService')
  readonly messageQueueService: IMessageQueueService,
  readonly configService: ConfigService,
  private readonly mcpService: McpService,
  private readonly softwareMapper: PermitSoftwareMapper,
  private readonly alertMapper: PermitAlertMapper, // ADD THIS LINE
) {
  super(configService, messageQueueService);
}
```

**Step 2: Implement handleAlertCreate method**

Modify: `src/modules/permit/services/permit-push.service.ts:156-166`

Replace the entire `handleAlertCreate` method with:

```typescript
/**
 * Handle alert creation events from RabbitMQ
 * Transforms PermitLog entities to McpAlert format and pushes to MCP API
 *
 * Triggered by: permit.alerts.created routing key
 * Alert Types: EXPIRATION (1), STATUS_CHANGE (2), OTHERS (9)
 *
 * @param message RabbitMQ message containing PermitLog[] in JSON format
 */
override async handleAlertCreate(message: {
  content: Buffer;
}): Promise<void> {
  try {
    const content = JSON.parse(message.content.toString()) as PermitLog[];
    if (!content.length) return;

    await this.mcpService.pushAlerts(content, this.alertMapper);

    this.logger.log(
      `handleAlertCreate successfully: ${content
        .map((item) => item.id)
        .join(',')}`,
    );
  } catch (error: unknown) {
    this.logger.error(
      `Error handleAlertCreate: ${
        error instanceof Error ? error.message : 'Unknown error'
      }`,
    );
    throw error;
  }
}
```

**Step 3: Add import for PermitLog type**

Verify import at top of file: `src/modules/permit/services/permit-push.service.ts:7`

```typescript
import { PermitLog } from '../entities/permit_log.entity';
```

**Step 4: Run tests to verify they pass**

Run: `pnpm test -- src/modules/permit/services/permit-push.service.spec.ts`

Expected: PASS with "Tests: 7 passed, 7 total"

**Step 5: Commit implementation**

```bash
git add src/modules/permit/services/permit-push.service.ts
git commit -m "feat(permit): implement handleAlertCreate for expiration alerts"
```

---

## Task 6: Remove unused 'message' parameters in unimplemented handlers

**Files:**
- Modify: `src/modules/permit/services/permit-push.service.ts:169-178` (handleAlertUpdate)
- Modify: `src/modules/permit/services/permit-push.service.ts:185-194` (handleDeviceCreate)
- Modify: `src/modules/permit/services/permit-push.service.ts:197-206` (handleDeviceUpdate)
- Modify: `src/modules/permit/services/permit-push.service.ts:209-218` (handleDeviceDelete)

**Step 1: Fix TypeScript unused parameter warnings**

The existing code has `@typescript-eslint/no-unused-vars` eslint-disable comments but TypeScript still reports warnings. Remove the parameter completely and use `_message` naming convention.

Modify: `src/modules/permit/services/permit-push.service.ts:169`

```typescript
override async handleAlertUpdate(_message: {
  content: Buffer;
}): Promise<void> {
  this.logger.error(
    'handleAlertUpdate not implemented for PermitPushService',
  );
  throw new Error(
    'handleAlertUpdate not implemented for permit module - only handleAlertCreate is implemented',
  );
}
```

Modify: `src/modules/permit/services/permit-push.service.ts:185`

```typescript
override async handleDeviceCreate(_message: {
  content: Buffer;
}): Promise<void> {
  this.logger.error(
    'handleDeviceCreate not implemented for PermitPushService',
  );
  throw new Error(
    'handleDeviceCreate not implemented for permit module - permits are software-based, not device-based',
  );
}
```

Modify: `src/modules/permit/services/permit-push.service.ts:197`

```typescript
override async handleDeviceUpdate(_message: {
  content: Buffer;
}): Promise<void> {
  this.logger.error(
    'handleDeviceUpdate not implemented for PermitPushService',
  );
  throw new Error(
    'handleDeviceUpdate not implemented for permit module - permits are software-based, not device-based',
  );
}
```

Modify: `src/modules/permit/services/permit-push.service.ts:209`

```typescript
override async handleDeviceDelete(_message: {
  content: Buffer;
}): Promise<void> {
  this.logger.error(
    'handleDeviceDelete not implemented for PermitPushService',
  );
  throw new Error(
    'handleDeviceDelete not implemented for permit module - permits are software-based, not device-based',
  );
}
```

**Step 2: Remove eslint-disable comments**

Remove the `// eslint-disable-next-line @typescript-eslint/no-unused-vars` comments above each method since we're using `_message` convention which is standard TypeScript practice.

**Step 3: Run linter to verify**

Run: `pnpm lint`

Expected: No TypeScript warnings for unused 'message' parameters

**Step 4: Commit cleanup**

```bash
git add src/modules/permit/services/permit-push.service.ts
git commit -m "refactor(permit): fix unused parameter warnings in unimplemented handlers"
```

---

## Task 7: Register PermitAlertMapper in PermitModule

**Files:**
- Modify: `src/modules/permit/permit.module.ts` (add PermitAlertMapper to providers)

**Step 1: Add PermitAlertMapper to module providers**

Modify: `src/modules/permit/permit.module.ts`

Find the `providers` array and add `PermitAlertMapper`:

```typescript
providers: [
  PermitService,
  PermitPushService,
  PermitPullService,
  PermitFlowService,
  PermitSoftwareMapper,
  PermitAlertMapper, // ADD THIS LINE
],
```

**Step 2: Add import statement**

Add to top of file: `src/modules/permit/permit.module.ts`

```typescript
import { PermitAlertMapper } from './mappers/permit-alert.mapper';
```

**Step 3: Verify module compiles**

Run: `pnpm build`

Expected: Build succeeds without errors

**Step 4: Commit module update**

```bash
git add src/modules/permit/permit.module.ts
git commit -m "feat(permit): register PermitAlertMapper in module providers"
```

---

## Task 8: Integration Test - End-to-End Alert Flow

**Files:**
- Create: `src/modules/permit/services/permit-push.integration.spec.ts`

**Step 1: Write integration test**

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { PermitPushService } from './permit-push.service';
import { PermitAlertMapper } from '../mappers/permit-alert.mapper';
import { PermitSoftwareMapper } from '../mappers/permit-software.mapper';
import { McpService } from '../../mcp/services/mcp.service';
import { CompanyService } from '../../../common/services/company.service';
import { PermitLogTypes } from '../entities/permit_log.entity';
import { PermitStatus } from '../entities/permit.entity';
import { CicSoftwareCategory } from '../../mcp/enums/software-category.enum';
import { AlertLevel } from '../../mcp/enums/alert-level.enum';
import { AlertStatus } from '../../mcp/enums/alert-status.enum';

describe('PermitPushService Integration - Alert Flow', () => {
  let service: PermitPushService;
  let mcpService: jest.Mocked<McpService>;
  let companyService: jest.Mocked<CompanyService>;

  const mockPermitLog = {
    id: 'log-integration-123',
    permit_id: 999,
    type: PermitLogTypes.EXPIRED,
    log: {},
    created_by_id: 'user-integration',
    created_by_email: 'integration@test.com',
    created_by_name: 'Integration Test',
    timestamps: 1706400000,
    permit: {
      id: 999,
      pId: 'PERMIT-INT-001',
      company_code: 'SITE-INT',
      valid_start_time: new Date('2024-01-01'),
      valid_end_time: new Date('2024-01-27'),
      status: PermitStatus.EXPIRED,
      name: 'Integration Test Permit',
      address: '999 Integration St',
      created_at: new Date('2024-01-01'),
      updated_at: new Date('2024-01-27'),
    },
  };

  beforeEach(async () => {
    const mockMcpService = {
      pushAlerts: jest.fn().mockResolvedValue(undefined),
    };

    const mockCompanyService = {
      findAndMapCompanyCodeWithCicSiteId: jest
        .fn()
        .mockResolvedValue({ 'SITE-INT': { siteId: 'SITE-INT', cicSiteId: 888 } }),
    };

    const mockMessageQueueService = {
      subscribe: jest.fn(),
      getQueueName: jest.fn((key: string) => `integration.${key}`),
    };

    const mockConfigService = {
      get: jest.fn((key: string) => {
        if (key === 'rabbitmq.routingKey.permit') {
          return {
            alert_created: 'permit.alerts.created',
            alert_updated: 'permit.alerts.updated',
            software_created: 'permit.softwares.created',
            software_updated: 'permit.softwares.updated',
            software_deleted: 'permit.softwares.deleted',
          };
        }
        return undefined;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PermitPushService,
        PermitAlertMapper,
        {
          provide: McpService,
          useValue: mockMcpService,
        },
        {
          provide: CompanyService,
          useValue: mockCompanyService,
        },
        {
          provide: PermitSoftwareMapper,
          useValue: {},
        },
        {
          provide: 'IMessageQueueService',
          useValue: mockMessageQueueService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<PermitPushService>(PermitPushService);
    mcpService = module.get(McpService);
    companyService = module.get(CompanyService);
  });

  it('should transform PermitLog to McpAlert and push to MCP API', async () => {
    const message = {
      content: Buffer.from(JSON.stringify([mockPermitLog])),
    };

    await service.handleAlertCreate(message);

    // Verify CompanyService was called
    expect(companyService.findAndMapCompanyCodeWithCicSiteId).toHaveBeenCalledWith([
      'SITE-INT',
    ]);

    // Verify McpService.pushAlerts was called with correct data structure
    expect(mcpService.pushAlerts).toHaveBeenCalledTimes(1);

    // Extract the actual alert passed to pushAlerts
    const callArgs = mcpService.pushAlerts.mock.calls[0];
    const sourceData = callArgs[0];
    const mapper = callArgs[1];

    expect(sourceData).toEqual([mockPermitLog]);
    expect(mapper).toBeInstanceOf(PermitAlertMapper);
  });

  it('should create alert with correct structure when mapper is invoked', async () => {
    // Create a real PermitAlertMapper instance
    const mapper = new PermitAlertMapper(companyService);

    const alerts = await mapper.toAlert(mockPermitLog);

    expect(alerts).toHaveLength(1);

    const alert = alerts[0];

    // Verify required fields
    expect(alert.category4S).toBe(CicSoftwareCategory.E_PERMIT);
    expect(alert.siteId).toBe('SITE-INT');
    expect(alert.cicSiteId).toBe(888);
    expect(alert.deviceSn).toBe('PERMIT-INT-001');
    expect(alert.pushAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    // Verify alert properties
    expect(alert.alertProperties.alertId).toBe('log-integration-123');
    expect(alert.alertProperties.alertType).toBe('1'); // EXPIRATION
    expect(alert.alertProperties.alertLevel).toBe(AlertLevel.CRITICAL);
    expect(alert.alertProperties.alertStatus).toBe(AlertStatus.UNPROCESSED);
    expect(alert.alertProperties.alertTime).toBe('2024-01-28T00:00:00.000Z');

    // Verify multi-language message
    expect(alert.alertProperties.alertMessage).toHaveProperty('en-HK');
    expect(alert.alertProperties.alertMessage).toHaveProperty('zh-HK');
    expect(alert.alertProperties.alertMessage).toHaveProperty('zh-CN');

    // Verify additional properties
    expect(alert.additionalProperties).toMatchObject({
      expirationTime: '2024-01-27T00:00:00.000Z',
      permitStatus: PermitStatus.EXPIRED,
    });
  });

  it('should handle multiple PermitLogs in single message', async () => {
    const logs = [
      mockPermitLog,
      { ...mockPermitLog, id: 'log-integration-456', permit_id: 1000 },
    ];

    const message = {
      content: Buffer.from(JSON.stringify(logs)),
    };

    await service.handleAlertCreate(message);

    expect(mcpService.pushAlerts).toHaveBeenCalledWith(logs, expect.any(PermitAlertMapper));
  });
});
```

**Step 2: Run integration tests**

Run: `pnpm test -- src/modules/permit/services/permit-push.integration.spec.ts`

Expected: PASS with "Tests: 3 passed, 3 total"

**Step 3: Commit integration tests**

```bash
git add src/modules/permit/services/permit-push.integration.spec.ts
git commit -m "test(permit): add integration tests for alert push flow"
```

---

## Task 9: Update Documentation

**Files:**
- Create: `docs/permit-alert-implementation.md`
- Modify: `README.md` (if alert flow should be documented in main readme)

**Step 1: Create comprehensive implementation documentation**

Create: `docs/permit-alert-implementation.md`

```markdown
# Permit Alert Implementation

## Overview

This document describes the implementation of alert handling for the Permit module, specifically for permit expiration events.

## Architecture

The implementation follows the existing alert pattern from smart-watches and smart-locks modules:

```
RabbitMQ Message (permit.alerts.created)
    ↓
PermitPushService.handleAlertCreate()
    ↓
PermitLog[] (parsed from message)
    ↓
PermitAlertMapper.toAlert()
    ↓
McpAlert[] (transformed with company mappings)
    ↓
McpService.pushAlerts()
    ↓
POST /api/v1/alerts to CMP API
```

## Components

### 1. Alert Type Constants

**File:** `src/modules/permit/constants/alert-type.constant.ts`

Defines three permit-specific alert types:
- `EXPIRATION` (1) - Permit has expired, alert level: CRITICAL
- `STATUS_CHANGE` (2) - Permit status changed, alert level: MAJOR
- `OTHERS` (9) - Other permit events, alert level: NOTIFICATION

### 2. PermitAlertMapper

**File:** `src/modules/permit/mappers/permit-alert.mapper.ts`

Transforms `PermitLog` entities into `McpAlert` format for the MCP API.

**Key Features:**
- Batch resolves company codes to CIC site IDs via `CompanyService`
- Maps `PermitLogTypes` to alert types and levels
- Uses permit ID (`pId`) as the device serial number
- Converts timestamp from seconds to ISO 8601 format
- Includes expiration time and permit status in `additionalProperties`
- Generates multi-language alert messages via `getPermitAlertMessage()`

**Alert Type Mapping:**
```typescript
PermitLogTypes.EXPIRED → EXPIRATION (AlertLevel.CRITICAL)
PermitLogTypes.STATUS_CHANGED → STATUS_CHANGE (AlertLevel.MAJOR)
Others → OTHERS (AlertLevel.NOTIFICATION)
```

### 3. PermitPushService.handleAlertCreate()

**File:** `src/modules/permit/services/permit-push.service.ts`

**Routing Key:** `permit.alerts.created` (from `CIC_PERMIT_ALERT_CREATED_ROUTING_KEY` env var)

**Flow:**
1. Parse RabbitMQ message content as `PermitLog[]`
2. Return early if array is empty
3. Call `McpService.pushAlerts(content, alertMapper)`
4. Log success with permit log IDs
5. On error: log and re-throw

## Data Flow

### Input: PermitLog from RabbitMQ

```json
{
  "id": "log-123",
  "permit_id": 456,
  "type": "EXPIRED",
  "log": {},
  "created_by_id": "user-1",
  "created_by_email": "test@example.com",
  "created_by_name": "Test User",
  "timestamps": 1706400000,
  "permit": {
    "id": 456,
    "pId": "PERMIT-001",
    "company_code": "SITE-123",
    "valid_start_time": "2024-01-01T00:00:00.000Z",
    "valid_end_time": "2024-01-27T00:00:00.000Z",
    "status": "EXPIRED",
    "name": "Test Permit",
    "address": "123 Test St"
  }
}
```

### Output: McpAlert to CMP API

```json
{
  "category4S": "E_PERMIT",
  "siteId": "SITE-123",
  "cicSiteId": 789,
  "deviceSn": "PERMIT-001",
  "pushAt": "2024-01-28T12:00:00.000Z",
  "alertProperties": {
    "alertId": "log-123",
    "alertType": "1",
    "alertLevel": 2,
    "alertStatus": 0,
    "alertMessage": {
      "en-HK": "Permit expired",
      "zh-HK": "許可證已過期",
      "zh-CN": "许可证已过期"
    },
    "alertTime": "2024-01-28T00:00:00.000Z"
  },
  "additionalProperties": {
    "expirationTime": "2024-01-27T00:00:00.000Z",
    "permitStatus": "EXPIRED"
  }
}
```

## Configuration

### Environment Variables

```env
# RabbitMQ routing key for permit alert creation
CIC_PERMIT_ALERT_CREATED_ROUTING_KEY=permit.alerts.created

# RabbitMQ routing key for permit alert updates (not yet implemented)
CIC_PERMIT_ALERT_UPDATED_ROUTING_KEY=permit.alerts.updated
```

### RabbitMQ Queue Names

Queues are named using the pattern: `{RABBITMQ_QUEUE_PREFIX}.{routing_key}`

Example:
- Development: `dev.permit.alerts.created`
- Production: `prod.permit.alerts.created`

## Testing

### Unit Tests

**PermitAlertMapper Tests:** `src/modules/permit/mappers/permit-alert.mapper.spec.ts`
- Verifies single and array PermitLog transformation
- Tests alert type and level mapping
- Validates multi-language message structure
- Checks timestamp conversion from seconds to ISO format
- Confirms company code resolution

**PermitPushService Tests:** `src/modules/permit/services/permit-push.service.spec.ts`
- Tests handleAlertCreate with valid and invalid inputs
- Verifies McpService.pushAlerts is called correctly
- Checks error handling and logging

### Integration Tests

**Alert Flow Tests:** `src/modules/permit/services/permit-push.integration.spec.ts`
- End-to-end flow from RabbitMQ message to MCP API call
- Validates complete alert structure with real mapper
- Tests batch processing of multiple logs

## Important Notes

### Permits as Software, Not Devices

Permits are categorized as **SOFTWARE** (`CicSoftwareCategory.E_PERMIT`), not devices. This is consistent with how the PermitSoftwareMapper works for software CRUD operations.

However, for alerts:
- The `deviceSn` field is required by the MCP API
- We use the permit's `pId` (CIC permit ID) as the device serial number
- This allows the MCP system to associate alerts with specific permits

### Timestamp Conversion

`PermitLog.timestamps` is stored as **Unix timestamp in seconds**, but the MCP API expects **ISO 8601 strings**:

```typescript
alertTime: moment(log.timestamps * 1000).toISOString()
```

Always multiply by 1000 when converting.

### Company Code Resolution

Always use `CompanyService.findAndMapCompanyCodeWithCicSiteId()` to resolve company codes to CIC site IDs. This is done in batch for performance.

If no mapping is found, fallback to using the raw `company_code` as `siteId` with `cicSiteId` undefined.

### Unimplemented Handlers

The following handlers are **NOT implemented** and will throw errors if called:
- `handleAlertUpdate()` - Not yet implemented for permits
- `handleDeviceCreate/Update/Delete()` - Permits are software-based, not device-based

## Future Enhancements

### Implement handleAlertUpdate()

Currently, `handleAlertUpdate()` throws "not implemented" error. To implement:

1. Create `PermitAlertMapper.toAlertUpdate()` method
2. Implement update logic in `PermitPushService.handleAlertUpdate()`
3. Subscribe to `permit.alerts.updated` routing key

### Add More Alert Types

Consider adding alert types for:
- Permit about to expire (warning, e.g., 7 days before)
- Permit application submitted
- Permit application rejected
- Permit renewed

## Troubleshooting

### Alert Not Pushed to MCP

**Check:**
1. RabbitMQ connection is active: `docker logs rabbitmq`
2. Routing key is correctly configured: `CIC_PERMIT_ALERT_CREATED_ROUTING_KEY`
3. Queue name matches: `{prefix}.permit.alerts.created`
4. PermitLog includes related `permit` entity (required for mapping)
5. MCP API is reachable and credentials are valid

**Logs:**
```bash
# Success log
[PermitPushService] handleAlertCreate successfully: log-123,log-456

# Error log
[PermitPushService] Error handleAlertCreate: <error message>
```

### Company Code Not Resolved

If `cicSiteId` is `undefined` in alerts:
1. Check that `company_code` exists in the `companies` table
2. Verify `cic_site_id` column is populated
3. Run CompanyService query manually to debug

### Timestamp Issues

If alert times are incorrect:
1. Verify `PermitLog.timestamps` is in seconds (not milliseconds)
2. Check timezone configuration (should use UTC)
3. Confirm moment.js is correctly multiplying by 1000

## Related Documentation

- **MCP Alert Interface:** `src/modules/mcp/interfaces/mcp-alert.interface.ts`
- **Alert Levels:** `src/modules/mcp/enums/alert-level.enum.ts`
- **Alert Status:** `src/modules/mcp/enums/alert-status.enum.ts`
- **RabbitMQ Config:** `src/config/rabbitmq.config.ts`
- **Smart Watch Alert Reference:** `src/modules/smart-watches/services/smart-watch-push.service.ts`
```

**Step 2: Commit documentation**

```bash
git add docs/permit-alert-implementation.md
git commit -m "docs(permit): add comprehensive alert implementation documentation"
```

---

## Task 10: Run Full Test Suite

**Files:**
- None (verification step)

**Step 1: Run all permit module tests**

Run: `pnpm test -- src/modules/permit/`

Expected: All tests pass

**Step 2: Run full application test suite**

Run: `pnpm test`

Expected: No regressions, all tests pass

**Step 3: Run linter**

Run: `pnpm lint`

Expected: No linting errors

**Step 4: Build application**

Run: `pnpm build`

Expected: Build succeeds without errors

**Step 5: Verify no TypeScript errors**

Check TypeScript compilation:

Run: `npx tsc --noEmit`

Expected: No compilation errors

---

## Task 11: Manual Testing Verification Checklist

**Files:**
- None (manual verification)

**Step 1: Create manual test checklist**

Create a checklist for manual testing (not committed):

```markdown
## Manual Testing Checklist

### Prerequisites
- [ ] RabbitMQ is running
- [ ] CMP API is accessible
- [ ] Database has test permit data
- [ ] Environment variables are configured

### Test Scenarios

#### 1. Expire a Permit
- [ ] Create a permit with `valid_end_time` in the past
- [ ] Trigger permit expiration workflow
- [ ] Verify PermitLog is created with `type: EXPIRED`
- [ ] Verify RabbitMQ message is published to `permit.alerts.created`
- [ ] Check application logs for "handleAlertCreate successfully"
- [ ] Verify alert appears in CMP API

#### 2. Change Permit Status
- [ ] Update permit status (e.g., active → suspended)
- [ ] Verify PermitLog is created with `type: STATUS_CHANGED`
- [ ] Verify RabbitMQ message is published
- [ ] Check application logs
- [ ] Verify alert in CMP API with alert type 2

#### 3. Error Handling
- [ ] Send malformed JSON to RabbitMQ queue
- [ ] Verify error is logged: "Error handleAlertCreate"
- [ ] Verify application doesn't crash

#### 4. Empty Message Handling
- [ ] Send empty array `[]` to RabbitMQ
- [ ] Verify no API call is made (early return)
- [ ] No errors logged

#### 5. Batch Processing
- [ ] Send multiple PermitLogs in single message
- [ ] Verify all are processed
- [ ] Check log contains all IDs: "log-1,log-2,log-3"

### Verification Points
- [ ] Alert has correct category4S: "E_PERMIT"
- [ ] Alert deviceSn matches permit pId
- [ ] Alert level is CRITICAL (2) for expiration
- [ ] Alert status is UNPROCESSED (0)
- [ ] Alert message has en-HK, zh-HK, zh-CN translations
- [ ] additionalProperties includes expirationTime and permitStatus
- [ ] Company code is resolved to cicSiteId
```

**Step 2: Document test results**

After manual testing, document results in:

Create: `docs/permit-alert-test-results.md`

```markdown
# Permit Alert Manual Test Results

**Date:** [Date of testing]
**Tester:** [Your name]
**Environment:** [Development/UAT]

## Test Results

### 1. Expire Permit Test
- Status: [PASS/FAIL]
- Notes: [Any observations]

### 2. Status Change Test
- Status: [PASS/FAIL]
- Notes: [Any observations]

### 3. Error Handling Test
- Status: [PASS/FAIL]
- Notes: [Any observations]

### 4. Empty Message Test
- Status: [PASS/FAIL]
- Notes: [Any observations]

### 5. Batch Processing Test
- Status: [PASS/FAIL]
- Notes: [Any observations]

## Issues Found
[List any issues discovered during testing]

## Recommendations
[Any improvements or follow-up work needed]
```

---

## Task 12: Final Commit and Summary

**Files:**
- None (final summary)

**Step 1: Review all commits**

Run: `git log --oneline --since="1 day ago"`

Expected: See all 11 commits from this implementation

**Step 2: Create final summary commit**

```bash
git add -A
git commit -m "feat(permit): complete handleAlertCreate implementation

Implements expiration alert handling for permit module:
- Add PermitAlertType constants (EXPIRATION, STATUS_CHANGE, OTHERS)
- Create PermitAlertMapper to transform PermitLog to McpAlert
- Implement handleAlertCreate in PermitPushService
- Add comprehensive unit and integration tests
- Fix TypeScript unused parameter warnings
- Add documentation for alert implementation

Alert types:
- EXPIRATION (1): Critical level, triggered on permit expiry
- STATUS_CHANGE (2): Major level, triggered on status changes
- OTHERS (9): Notification level, for other events

References: SA-XXX"
```

**Step 3: Push to feature branch**

```bash
git push origin feat/permit-alert-expiration
```

---

## Implementation Summary

### Files Created (7)
1. `src/modules/permit/constants/alert-type.constant.ts` - Alert type enum
2. `src/modules/permit/constants/alert-type.constant.spec.ts` - Alert type tests
3. `src/modules/permit/mappers/permit-alert.mapper.ts` - Alert mapper implementation
4. `src/modules/permit/mappers/permit-alert.mapper.spec.ts` - Alert mapper tests
5. `src/modules/permit/services/permit-push.service.spec.ts` - Service tests
6. `src/modules/permit/services/permit-push.integration.spec.ts` - Integration tests
7. `docs/permit-alert-implementation.md` - Implementation documentation

### Files Modified (2)
1. `src/modules/permit/services/permit-push.service.ts` - Implement handleAlertCreate
2. `src/modules/permit/permit.module.ts` - Register PermitAlertMapper

### Test Coverage
- **Unit Tests:** 21 tests (14 mapper + 7 service)
- **Integration Tests:** 3 tests
- **Total:** 24 automated tests

### Key Patterns Used
- **TDD:** Write tests first, then implementation
- **DRY:** Reuse existing CompanyService, McpService, alert enums
- **YAGNI:** Only implement what's needed (expiration alerts)
- **Frequent Commits:** 11+ commits, each with single responsibility

### Dependencies
- Existing: `McpService`, `CompanyService`, `McpAlertMapper` interface
- New: `PermitAlertMapper`, `PermitAlertType` constants
- No new packages required

### Testing Commands
```bash
# Unit tests
pnpm test -- src/modules/permit/

# Integration tests
pnpm test -- src/modules/permit/services/permit-push.integration.spec.ts

# Full suite
pnpm test

# Lint
pnpm lint

# Build
pnpm build
```

---

## Next Steps (Future Work)

1. **Implement handleAlertUpdate()** - Currently throws "not implemented"
2. **Add Alert Type: EXPIRATION_WARNING** - Alert 7 days before expiry
3. **Optimize Batch Processing** - If messages exceed 100 logs, process in chunks
4. **Add Metrics** - Track alert push success/failure rates
5. **Implement Retry Logic** - If MCP API fails, retry with exponential backoff (may already exist in McpService)

---

**Plan Status:** ✅ COMPLETE

**Plan Saved To:** `docs/plans/2026-01-28-permit-alert-expiration.md`
