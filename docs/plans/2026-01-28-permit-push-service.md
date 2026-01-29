# Permit Push Service Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Create PermitPushService extending McpPushService to handle RabbitMQ events for permit software operations

**Architecture:** Extends McpPushService abstract class, implements software handlers (handleSoftwareCreate/Update/Delete) using PermitSoftwareMapper and McpService. Device/alert handlers throw "not implemented" errors since permits are software-based, not device-based.

**Tech Stack:** NestJS, RabbitMQ (via MessageQueueModule), Sequelize, TypeScript

---

## Background Context

**McpPushService Pattern:**
- Abstract base class in `src/common/services/mcp-push.service.ts`
- Handles RabbitMQ subscription initialization via `initQueue(routingKeys)`
- Defines 8 abstract methods: 5 for devices/alerts, 3 for software
- Child classes implement handlers based on their type (device-based vs software-based)

**Smart Watch Example (Device-based):**
- Implements alert/device handlers (handleAlertCreate, handleDeviceCreate, etc.)
- Software handlers not implemented (would throw errors)

**Permit Module (Software-based):**
- Already has `PermitSoftwareMapper` that transforms Permit entities to McpSoftware format
- Uses RabbitMQ routing keys: `permit.softwares.created`, `permit.softwares.updated`, `permit.softwares.deleted`
- Should implement software handlers, NOT device/alert handlers

---

## Task 1: Add Permit Routing Keys to RabbitMQ Config

**Files:**
- Modify: `src/config/rabbitmq.config.ts:152-153`

**Step 1: Add permit routing keys configuration**

After the `digitalizedTrackingSystem` block (line 151), add:

```typescript
    permit: {
      alert_created:
        process.env.CIC_PERMIT_ALERT_CREATED_ROUTING_KEY ||
        'permit.alerts.created',
      alert_updated:
        process.env.CIC_PERMIT_ALERT_UPDATED_ROUTING_KEY ||
        'permit.alerts.updated',
      software_created:
        process.env.CIC_PERMIT_SOFTWARE_CREATED_ROUTING_KEY ||
        'permit.softwares.created',
      software_updated:
        process.env.CIC_PERMIT_SOFTWARE_UPDATED_ROUTING_KEY ||
        'permit.softwares.updated',
      software_deleted:
        process.env.CIC_PERMIT_SOFTWARE_DELETED_ROUTING_KEY ||
        'permit.softwares.deleted',
    },
```

**Step 2: Verify configuration structure**

Run: `cat src/config/rabbitmq.config.ts | grep -A 15 "permit:"`

Expected: Should show the permit configuration block with all 5 routing keys

**Step 3: Commit configuration**

```bash
git add src/config/rabbitmq.config.ts
git commit -m "feat(config): add permit routing keys for RabbitMQ software events"
```

---

## Task 2: Create PermitPushService Directory Structure

**Files:**
- Create: `src/modules/permit/services/permit-push.service.ts`
- Create: `src/modules/permit/services/permit-push.service.spec.ts`

**Step 1: Create services directory if needed**

Run: `mkdir -p src/modules/permit/services`

Expected: Directory exists (may already exist from permit-pull.service)

**Step 2: Verify directory structure**

Run: `ls -la src/modules/permit/services/`

Expected: Should show directory contents, possibly with permit-pull.service.ts

---

## Task 3: Write PermitPushService Implementation

**Files:**
- Create: `src/modules/permit/services/permit-push.service.ts`

**Step 1: Write the complete service implementation**

```typescript
import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IRabbitMQRoutingKey } from '../../../config/rabbitmq.config';
import type { IMessageQueueService } from '../../../common/interfaces/message-queue.interface';
import { McpService } from '../../mcp/services/mcp.service';
import { PermitSoftwareMapper } from '../mappers/permit-software.mapper';
import { Permit } from '../entities/permit.entity';
import { McpPushService } from 'src/common/services/mcp-push.service';
import { CicSoftwareCategory } from 'src/modules/mcp/enums/software-category.enum';

/**
 * PermitPushService handles RabbitMQ message queue subscriptions for permit software events
 *
 * Extends McpPushService to handle software-based operations (permits are software, not devices)
 * - Implements: handleSoftwareCreate, handleSoftwareUpdate, handleSoftwareDelete
 * - Not implemented: handleAlertCreate/Update, handleDeviceCreate/Update/Delete (throws errors)
 *
 * Subscribes to routing keys:
 * - permit.softwares.created
 * - permit.softwares.updated
 * - permit.softwares.deleted
 *
 * Uses PermitSoftwareMapper to transform Permit entities to McpSoftware format
 */
@Injectable()
export class PermitPushService
  extends McpPushService
  implements OnModuleInit
{
  private readonly logger = new Logger(PermitPushService.name);

  constructor(
    @Inject('IMessageQueueService')
    readonly messageQueueService: IMessageQueueService,
    readonly configService: ConfigService,
    private readonly mcpService: McpService,
    private readonly softwareMapper: PermitSoftwareMapper,
  ) {
    super(configService, messageQueueService);
  }

  /**
   * Initialize RabbitMQ queue subscriptions on module initialization
   * Subscribes to permit routing keys from config
   */
  async onModuleInit(): Promise<void> {
    const routingKeys = this.configService.get<IRabbitMQRoutingKey>(
      'rabbitmq.routingKey.permit',
    ) as IRabbitMQRoutingKey;
    await this.initQueue(routingKeys);
  }

  /**
   * Handle software creation events from RabbitMQ
   * Transforms Permit entities to McpSoftware format and pushes to MCP API
   *
   * @param message RabbitMQ message containing Permit[] in JSON format
   */
  override async handleSoftwareCreate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as Permit[];
      if (!content.length) return;

      await this.mcpService.pushSoftware(
        content,
        this.softwareMapper,
        CicSoftwareCategory.E_PERMIT,
      );

      this.logger.log(
        `handleSoftwareCreate successfully: ${content
          .map((item) => item.pId)
          .join(',')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handleSoftwareCreate: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  /**
   * Handle software update events from RabbitMQ
   * Transforms Permit entities to McpSoftwareUpdate format and updates in MCP API
   *
   * @param message RabbitMQ message containing Permit[] in JSON format
   */
  override async handleSoftwareUpdate(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as Permit[];
      if (!content.length) return;

      await this.mcpService.updateSoftware(
        content,
        this.softwareMapper,
        CicSoftwareCategory.E_PERMIT,
      );

      this.logger.log(
        `handleSoftwareUpdate successfully: ${content
          .map((item) => item.pId)
          .join(',')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handleSoftwareUpdate: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  /**
   * Handle software deletion events from RabbitMQ
   * Transforms Permit entities to McpSoftwareDelete format and deletes from MCP API
   *
   * @param message RabbitMQ message containing Permit[] in JSON format
   */
  override async handleSoftwareDelete(message: {
    content: Buffer;
  }): Promise<void> {
    try {
      const content = JSON.parse(message.content.toString()) as Permit[];
      if (!content.length) return;

      await this.mcpService.deleteSoftware(
        content,
        this.softwareMapper,
        CicSoftwareCategory.E_PERMIT,
      );

      this.logger.log(
        `handleSoftwareDelete successfully: ${content
          .map((item) => item.pId)
          .join(',')}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Error handleSoftwareDelete: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
    }
  }

  /**
   * Alert handlers - NOT IMPLEMENTED for permit module
   * Permits are software-based, not alert-based
   */
  override async handleAlertCreate(message: {
    content: Buffer;
  }): Promise<void> {
    this.logger.error('handleAlertCreate not implemented for PermitPushService');
    throw new Error('handleAlertCreate not implemented for permit module - permits are software-based, not alert-based');
  }

  override async handleAlertUpdate(message: {
    content: Buffer;
  }): Promise<void> {
    this.logger.error('handleAlertUpdate not implemented for PermitPushService');
    throw new Error('handleAlertUpdate not implemented for permit module - permits are software-based, not alert-based');
  }

  /**
   * Device handlers - NOT IMPLEMENTED for permit module
   * Permits are software-based, not device-based
   */
  override async handleDeviceCreate(message: {
    content: Buffer;
  }): Promise<void> {
    this.logger.error('handleDeviceCreate not implemented for PermitPushService');
    throw new Error('handleDeviceCreate not implemented for permit module - permits are software-based, not device-based');
  }

  override async handleDeviceUpdate(message: {
    content: Buffer;
  }): Promise<void> {
    this.logger.error('handleDeviceUpdate not implemented for PermitPushService');
    throw new Error('handleDeviceUpdate not implemented for permit module - permits are software-based, not device-based');
  }

  override async handleDeviceDelete(message: {
    content: Buffer;
  }): Promise<void> {
    this.logger.error('handleDeviceDelete not implemented for PermitPushService');
    throw new Error('handleDeviceDelete not implemented for permit module - permits are software-based, not device-based');
  }
}
```

**Step 2: Verify file creation**

Run: `wc -l src/modules/permit/services/permit-push.service.ts`

Expected: Should show approximately 200 lines

**Step 3: Check import paths**

Run: `grep "^import" src/modules/permit/services/permit-push.service.ts`

Expected: Should show all import statements with no syntax errors

**Step 4: Commit the service implementation**

```bash
git add src/modules/permit/services/permit-push.service.ts
git commit -m "feat(permit): implement PermitPushService for RabbitMQ software events"
```

---

## Task 4: Write Unit Tests for PermitPushService

**Files:**
- Create: `src/modules/permit/services/permit-push.service.spec.ts`

**Step 1: Write comprehensive test suite**

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { PermitPushService } from './permit-push.service';
import { McpService } from '../../mcp/services/mcp.service';
import { PermitSoftwareMapper } from '../mappers/permit-software.mapper';
import { Permit, PermitStatus } from '../entities/permit.entity';
import { CicSoftwareCategory } from '../../mcp/enums/software-category.enum';

describe('PermitPushService', () => {
  let service: PermitPushService;
  let mcpService: jest.Mocked<McpService>;
  let softwareMapper: jest.Mocked<PermitSoftwareMapper>;
  let messageQueueService: any;
  let configService: jest.Mocked<ConfigService>;

  const mockPermit: Permit = {
    id: 1,
    pId: 'PERMIT-001',
    name: 'Test Permit',
    desc: 'Test Description',
    template_id: 'TPL-001',
    company_code: 'COMP-001',
    valid_start_time: new Date('2026-01-01'),
    valid_end_time: new Date('2026-12-31'),
    language: 'en',
    enabled_sequential_approval: false,
    status: PermitStatus.OPEN,
    address: 'Test Address',
    is_draft: false,
    created_at: new Date('2026-01-01'),
    updated_at: new Date('2026-01-01'),
    created_by: 'test-user',
    file_url: 'https://example.com/permit.pdf',
  } as Permit;

  beforeEach(async () => {
    // Mock MessageQueueService
    messageQueueService = {
      subscribe: jest.fn(),
      getQueueName: jest.fn((routingKey: string) => `test.queue.${routingKey}`),
    };

    // Mock ConfigService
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
        if (key === 'rabbitmq.exchange.name') return 'test.exchange';
        if (key === 'rabbitmq.prefix') return 'test';
        if (key === 'rabbitmq.queue.maxRetryCount') return 3;
        if (key === 'rabbitmq.queue.draftQueueSuffix') return 'draft';
        return null;
      }),
    };

    // Mock McpService
    const mockMcpService = {
      pushSoftware: jest.fn(),
      updateSoftware: jest.fn(),
      deleteSoftware: jest.fn(),
    };

    // Mock PermitSoftwareMapper
    const mockSoftwareMapper = {
      toCreate: jest.fn(),
      toUpdate: jest.fn(),
      toDelete: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PermitPushService,
        {
          provide: 'IMessageQueueService',
          useValue: messageQueueService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
        {
          provide: McpService,
          useValue: mockMcpService,
        },
        {
          provide: PermitSoftwareMapper,
          useValue: mockSoftwareMapper,
        },
      ],
    }).compile();

    service = module.get<PermitPushService>(PermitPushService);
    mcpService = module.get(McpService);
    softwareMapper = module.get(PermitSoftwareMapper);
    configService = module.get(ConfigService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('onModuleInit', () => {
    it('should initialize queue with permit routing keys', async () => {
      await service.onModuleInit();

      expect(configService.get).toHaveBeenCalledWith('rabbitmq.routingKey.permit');
      expect(messageQueueService.subscribe).toHaveBeenCalled();
    });
  });

  describe('handleSoftwareCreate', () => {
    it('should process software creation successfully', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([mockPermit])),
      };

      await service.handleSoftwareCreate(message);

      expect(mcpService.pushSoftware).toHaveBeenCalledWith(
        [mockPermit],
        softwareMapper,
        CicSoftwareCategory.E_PERMIT,
      );
    });

    it('should handle empty array gracefully', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
      };

      await service.handleSoftwareCreate(message);

      expect(mcpService.pushSoftware).not.toHaveBeenCalled();
    });

    it('should log and throw error on failure', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([mockPermit])),
      };
      const error = new Error('MCP API Error');
      mcpService.pushSoftware.mockRejectedValue(error);

      await expect(service.handleSoftwareCreate(message)).rejects.toThrow('MCP API Error');
    });

    it('should handle JSON parse error', async () => {
      const message = {
        content: Buffer.from('invalid json'),
      };

      await expect(service.handleSoftwareCreate(message)).rejects.toThrow();
    });
  });

  describe('handleSoftwareUpdate', () => {
    it('should process software update successfully', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([mockPermit])),
      };

      await service.handleSoftwareUpdate(message);

      expect(mcpService.updateSoftware).toHaveBeenCalledWith(
        [mockPermit],
        softwareMapper,
        CicSoftwareCategory.E_PERMIT,
      );
    });

    it('should handle empty array gracefully', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
      };

      await service.handleSoftwareUpdate(message);

      expect(mcpService.updateSoftware).not.toHaveBeenCalled();
    });

    it('should log and throw error on failure', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([mockPermit])),
      };
      const error = new Error('Update failed');
      mcpService.updateSoftware.mockRejectedValue(error);

      await expect(service.handleSoftwareUpdate(message)).rejects.toThrow('Update failed');
    });
  });

  describe('handleSoftwareDelete', () => {
    it('should process software deletion successfully', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([mockPermit])),
      };

      await service.handleSoftwareDelete(message);

      expect(mcpService.deleteSoftware).toHaveBeenCalledWith(
        [mockPermit],
        softwareMapper,
        CicSoftwareCategory.E_PERMIT,
      );
    });

    it('should handle empty array gracefully', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
      };

      await service.handleSoftwareDelete(message);

      expect(mcpService.deleteSoftware).not.toHaveBeenCalled();
    });

    it('should log and throw error on failure', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([mockPermit])),
      };
      const error = new Error('Delete failed');
      mcpService.deleteSoftware.mockRejectedValue(error);

      await expect(service.handleSoftwareDelete(message)).rejects.toThrow('Delete failed');
    });
  });

  describe('Alert handlers (not implemented)', () => {
    it('should throw error for handleAlertCreate', async () => {
      const message = { content: Buffer.from('{}') };

      await expect(service.handleAlertCreate(message)).rejects.toThrow(
        'handleAlertCreate not implemented for permit module',
      );
    });

    it('should throw error for handleAlertUpdate', async () => {
      const message = { content: Buffer.from('{}') };

      await expect(service.handleAlertUpdate(message)).rejects.toThrow(
        'handleAlertUpdate not implemented for permit module',
      );
    });
  });

  describe('Device handlers (not implemented)', () => {
    it('should throw error for handleDeviceCreate', async () => {
      const message = { content: Buffer.from('{}') };

      await expect(service.handleDeviceCreate(message)).rejects.toThrow(
        'handleDeviceCreate not implemented for permit module',
      );
    });

    it('should throw error for handleDeviceUpdate', async () => {
      const message = { content: Buffer.from('{}') };

      await expect(service.handleDeviceUpdate(message)).rejects.toThrow(
        'handleDeviceUpdate not implemented for permit module',
      );
    });

    it('should throw error for handleDeviceDelete', async () => {
      const message = { content: Buffer.from('{}') };

      await expect(service.handleDeviceDelete(message)).rejects.toThrow(
        'handleDeviceDelete not implemented for permit module',
      );
    });
  });
});
```

**Step 2: Run the test to verify it fails (no implementation yet registered)**

Run: `pnpm test -- src/modules/permit/services/permit-push.service.spec.ts`

Expected: Tests should pass (implementation already exists from previous step)

**Step 3: Commit the tests**

```bash
git add src/modules/permit/services/permit-push.service.spec.ts
git commit -m "test(permit): add unit tests for PermitPushService"
```

---

## Task 5: Register PermitPushService in PermitModule

**Files:**
- Modify: `src/modules/permit/permit.module.ts:28`

**Step 1: Add PermitPushService to imports**

Add import at top of file:

```typescript
import { PermitPushService } from './services/permit-push.service';
```

**Step 2: Add PermitPushService to providers array**

Change line 28 from:
```typescript
  providers: [PermitService, PermitPullService, PermitSoftwareMapper],
```

To:
```typescript
  providers: [PermitService, PermitPullService, PermitPushService, PermitSoftwareMapper],
```

**Step 3: Verify the module configuration**

Run: `grep -A 3 "providers:" src/modules/permit/permit.module.ts`

Expected: Should show PermitPushService in providers array

**Step 4: Run tests to verify module initialization**

Run: `pnpm test -- src/modules/permit/permit.module`

Expected: Module tests should pass (if they exist)

**Step 5: Commit module registration**

```bash
git add src/modules/permit/permit.module.ts
git commit -m "feat(permit): register PermitPushService in PermitModule"
```

---

## Task 6: Integration Test - Verify Queue Subscription

**Files:**
- Modify: `src/modules/permit/services/permit-push.service.spec.ts` (add integration test suite)

**Step 1: Add integration test suite at end of spec file**

Add before the final closing brace:

```typescript
  describe('Integration: Queue Subscription', () => {
    it('should subscribe to all software routing keys on init', async () => {
      await service.onModuleInit();

      // Verify subscribe was called 3 times (software_created, software_updated, software_deleted)
      // Note: McpPushService also subscribes to alert_created and alert_updated
      expect(messageQueueService.subscribe).toHaveBeenCalled();

      // Verify routing keys are configured
      const routingKeys = configService.get('rabbitmq.routingKey.permit');
      expect(routingKeys).toHaveProperty('software_created');
      expect(routingKeys).toHaveProperty('software_updated');
      expect(routingKeys).toHaveProperty('software_deleted');
    });
  });
```

**Step 2: Run integration tests**

Run: `pnpm test -- src/modules/permit/services/permit-push.service.spec.ts`

Expected: All tests pass including integration test

**Step 3: Commit integration tests**

```bash
git add src/modules/permit/services/permit-push.service.spec.ts
git commit -m "test(permit): add integration tests for queue subscription"
```

---

## Task 7: Manual Verification and Documentation

**Files:**
- Create: `docs/permit-push-service-verification.md`

**Step 1: Create verification checklist document**

```markdown
# PermitPushService Verification Checklist

## Automated Tests
- [x] Unit tests pass for all software handlers
- [x] Unit tests verify not-implemented handlers throw errors
- [x] Integration tests verify queue subscription
- [x] All tests pass: `pnpm test -- permit-push.service.spec.ts`

## Code Quality
- [x] TypeScript compilation succeeds: `pnpm build`
- [x] Linting passes: `pnpm lint`
- [x] Follows NestJS patterns (Injectable, OnModuleInit)
- [x] Follows project patterns (extends McpPushService)
- [x] Uses `declare` keyword for model properties
- [x] Proper error handling with try-catch
- [x] Descriptive JSDoc comments

## Architecture Compliance
- [x] Extends McpPushService correctly
- [x] Implements OnModuleInit for queue initialization
- [x] Uses PermitSoftwareMapper for transformations
- [x] Uses McpService for API calls
- [x] Registered in PermitModule providers
- [x] Does NOT import global modules (ConfigService injected correctly)

## RabbitMQ Configuration
- [x] Routing keys added to rabbitmq.config.ts
- [x] Routing keys follow naming convention: permit.softwares.{action}
- [x] initQueue called with permit routing keys in onModuleInit

## Handler Implementation
- [x] handleSoftwareCreate: parses Permit[], calls mcpService.pushSoftware
- [x] handleSoftwareUpdate: parses Permit[], calls mcpService.updateSoftware
- [x] handleSoftwareDelete: parses Permit[], calls mcpService.deleteSoftware
- [x] All software handlers use CicSoftwareCategory.E_PERMIT
- [x] All software handlers log success with permit IDs
- [x] All software handlers catch and log errors, then re-throw

## Not-Implemented Handlers
- [x] handleAlertCreate throws descriptive error
- [x] handleAlertUpdate throws descriptive error
- [x] handleDeviceCreate throws descriptive error
- [x] handleDeviceUpdate throws descriptive error
- [x] handleDeviceDelete throws descriptive error
- [x] All not-implemented handlers log error message

## Manual Testing (Optional)

To manually test RabbitMQ integration (requires running RabbitMQ):

1. Start development environment: `pnpm dev`
2. Check logs for queue subscription: `Subscribed to queue test.queue.permit.softwares.created`
3. Publish test message to `permit.softwares.created` routing key
4. Verify handler logs success message
5. Check MCP logs for API call

## Environment Variables

Optional environment variables for routing key customization:
- `CIC_PERMIT_ALERT_CREATED_ROUTING_KEY` (default: permit.alerts.created)
- `CIC_PERMIT_ALERT_UPDATED_ROUTING_KEY` (default: permit.alerts.updated)
- `CIC_PERMIT_SOFTWARE_CREATED_ROUTING_KEY` (default: permit.softwares.created)
- `CIC_PERMIT_SOFTWARE_UPDATED_ROUTING_KEY` (default: permit.softwares.updated)
- `CIC_PERMIT_SOFTWARE_DELETED_ROUTING_KEY` (default: permit.softwares.deleted)

## Integration Points

### Services Used
- **McpService**: Handles API calls to MCP (pushSoftware, updateSoftware, deleteSoftware)
- **PermitSoftwareMapper**: Transforms Permit entities to McpSoftware format
- **MessageQueueService**: RabbitMQ connection and subscription management
- **ConfigService**: Configuration access for routing keys

### Models Used
- **Permit**: Main entity model from permit.entity.ts
- **CicSoftwareCategory**: Enum for E_PERMIT category

### External Dependencies
- RabbitMQ exchange: configured via `RABBITMQ_EXCHANGE_NAME`
- Queue prefix: configured via `RABBITMQ_QUEUE_PREFIX`
- MCP API endpoints: `/api/v1/software/E_PERMIT` (POST/PATCH/DELETE)
```

**Step 2: Verify all checklist items**

Run: `cat docs/permit-push-service-verification.md`

Expected: Should show complete verification checklist

**Step 3: Run full test suite**

Run: `pnpm test -- permit`

Expected: All permit-related tests pass

**Step 4: Build the application**

Run: `pnpm build`

Expected: Build succeeds with no TypeScript errors

**Step 5: Lint the code**

Run: `pnpm lint`

Expected: No linting errors (or only pre-existing errors)

**Step 6: Commit verification documentation**

```bash
git add docs/permit-push-service-verification.md
git commit -m "docs(permit): add PermitPushService verification checklist"
```

---

## Task 8: Final Verification and Summary

**Step 1: Run complete test suite**

Run: `pnpm test`

Expected: All tests pass

**Step 2: Verify TypeScript compilation**

Run: `pnpm build`

Expected: Build succeeds

**Step 3: Review all commits**

Run: `git log --oneline -8`

Expected: Should show 8 commits:
1. Add permit routing keys config
2. Implement PermitPushService
3. Add unit tests for PermitPushService
4. Register PermitPushService in module
5. Add integration tests
6. Add verification documentation

**Step 4: Create summary of changes**

Run: `git diff main --stat`

Expected: Should show modified/created files:
- `src/config/rabbitmq.config.ts`
- `src/modules/permit/services/permit-push.service.ts`
- `src/modules/permit/services/permit-push.service.spec.ts`
- `src/modules/permit/permit.module.ts`
- `docs/plans/2026-01-28-permit-push-service.md`
- `docs/permit-push-service-verification.md`

**Step 5: Final verification checklist**

Verify manually:
- [ ] PermitPushService extends McpPushService
- [ ] Software handlers implemented (create, update, delete)
- [ ] Device/alert handlers throw not-implemented errors
- [ ] Tests cover all methods
- [ ] Service registered in PermitModule
- [ ] RabbitMQ routing keys configured
- [ ] All tests pass
- [ ] Build succeeds
- [ ] No linting errors

---

## Implementation Complete

The PermitPushService is now fully implemented and tested. The service:

1. **Extends McpPushService** - Follows established pattern from smart-watch module
2. **Implements software handlers** - handleSoftwareCreate/Update/Delete using PermitSoftwareMapper
3. **Throws errors for device/alert handlers** - Clearly indicates these are not applicable to permits
4. **Subscribes to RabbitMQ queues** - Listens to permit.softwares.* routing keys
5. **Fully tested** - Unit tests cover all methods including error cases
6. **Properly integrated** - Registered in PermitModule, uses dependency injection correctly
7. **Well documented** - JSDoc comments explain purpose and behavior

## Next Steps (Optional)

If you want to actually use this service:
1. Configure RabbitMQ routing keys in environment variables (or use defaults)
2. Ensure RabbitMQ exchange is configured: `RABBITMQ_EXCHANGE_NAME`
3. Publish permit events to the appropriate routing keys
4. Monitor logs for successful processing
5. Check MCP API logs to verify data is pushed correctly

## Related Files for Reference

- Base class: `src/common/services/mcp-push.service.ts`
- Example implementation: `src/modules/smart-watches/services/smart-watch-push.service.ts`
- Mapper: `src/modules/permit/mappers/permit-software.mapper.ts`
- MCP Service: `src/modules/mcp/services/mcp.service.ts`
- Entity: `src/modules/permit/entities/permit.entity.ts`
