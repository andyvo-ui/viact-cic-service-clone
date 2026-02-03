/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { DigitalizedTrackingPushService } from '../../services/digitalized-tracking-push.service';
import { McpService } from '../../../mcp/services/mcp.service';
import { PlantToolAlertMapper } from '../../mappers/plant-tool-alert.mapper';
import { PlantToolSoftwareMapper } from '../../mappers/plant-tool-software.mapper';
import { CicSoftwareCategory } from '../../../mcp/enums/software-category.enum';
import InventoryAlert from '../../entities/inventory-alert.entity';
import Inventory, { INVENTORY_STATUS } from '../../entities/inventory.entity';
import {
  createMockInventoryAlert,
  createMockInventory,
} from '../helpers/mock-factories';
import {
  createMockMessageQueueService,
  createMockConfigService,
  createMockMcpService,
  createMockAlertMapper,
  createMockSoftwareMapper,
} from '../helpers/mock-services';

describe('DigitalizedTrackingPushService', () => {
  let service: DigitalizedTrackingPushService;
  let mcpService: ReturnType<typeof createMockMcpService>;
  let alertMapper: ReturnType<typeof createMockAlertMapper>;
  let softwareMapper: ReturnType<typeof createMockSoftwareMapper>;

  const mockMessageQueueService = createMockMessageQueueService();
  const mockConfigService = createMockConfigService();

  beforeEach(async () => {
    const mockMcpService = createMockMcpService();
    const mockAlertMapper = createMockAlertMapper();
    const mockSoftwareMapper = createMockSoftwareMapper();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DigitalizedTrackingPushService,
        {
          provide: McpService,
          useValue: mockMcpService,
        },
        {
          provide: PlantToolAlertMapper,
          useValue: mockAlertMapper,
        },
        {
          provide: PlantToolSoftwareMapper,
          useValue: mockSoftwareMapper,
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

    service = module.get<DigitalizedTrackingPushService>(
      DigitalizedTrackingPushService,
    );
    mcpService = module.get(McpService);
    alertMapper = module.get(PlantToolAlertMapper);
    softwareMapper = module.get(PlantToolSoftwareMapper);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('handleAlertCreate', () => {
    it('should process single alert and call pushAlerts', async () => {
      const mockAlert = createMockInventoryAlert();

      const message = {
        content: Buffer.from(JSON.stringify([mockAlert])),
        fields: {},
        properties: {},
      };

      await service.handleAlertCreate(message);

      expect(mcpService.pushAlerts).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.pushAlerts.mock
        .calls[0][0] as InventoryAlert[];
      expect(calledWith).toHaveLength(1);
      expect(calledWith[0].id).toBe(mockAlert.id);
      expect(calledWith[0].inventoryId).toBe(mockAlert.inventoryId);
      expect(mcpService.pushAlerts).toHaveBeenCalledWith(
        expect.any(Array),
        alertMapper,
      );
    });

    it('should process multiple alerts and call pushAlerts once', async () => {
      const mockAlerts = [
        createMockInventoryAlert({ id: 'alert-1', inventoryId: 'inv-1' }),
        createMockInventoryAlert({ id: 'alert-2', inventoryId: 'inv-2' }),
      ];

      const message = {
        content: Buffer.from(JSON.stringify(mockAlerts)),
        fields: {},
        properties: {},
      };

      await service.handleAlertCreate(message);

      expect(mcpService.pushAlerts).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.pushAlerts.mock
        .calls[0][0] as InventoryAlert[];
      expect(calledWith).toHaveLength(2);
      expect(calledWith[0].id).toBe(mockAlerts[0].id);
      expect(calledWith[1].id).toBe(mockAlerts[1].id);
      expect(mcpService.pushAlerts).toHaveBeenCalledWith(
        expect.any(Array),
        alertMapper,
      );
    });

    it('should return early if content is empty array', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
        fields: {},
        properties: {},
      };

      await service.handleAlertCreate(message);

      expect(mcpService.pushAlerts).not.toHaveBeenCalled();
    });

    it('should throw error if JSON parsing fails', async () => {
      const message = {
        content: Buffer.from('invalid json'),
        fields: {},
        properties: {},
      };

      await expect(service.handleAlertCreate(message)).rejects.toThrow();
      expect(mcpService.pushAlerts).not.toHaveBeenCalled();
    });

    it('should throw error if pushAlerts fails', async () => {
      const mockAlert = createMockInventoryAlert();

      const error = new Error('Push failed');
      mcpService.pushAlerts.mockRejectedValueOnce(error);

      const message = {
        content: Buffer.from(JSON.stringify([mockAlert])),
        fields: {},
        properties: {},
      };

      await expect(service.handleAlertCreate(message)).rejects.toThrow(error);
      expect(mcpService.pushAlerts).toHaveBeenCalledTimes(1);
    });
  });

  describe('handleAlertUpdate', () => {
    it('should process single alert and call updateAlerts', async () => {
      const mockAlert = createMockInventoryAlert({
        title: 'Updated Alert',
        message: 'Updated message',
      });

      const message = {
        content: Buffer.from(JSON.stringify([mockAlert])),
        fields: {},
        properties: {},
      };

      await service.handleAlertUpdate(message);

      expect(mcpService.updateAlerts).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.updateAlerts.mock
        .calls[0][0] as InventoryAlert[];
      expect(calledWith).toHaveLength(1);
      expect(calledWith[0].id).toBe(mockAlert.id);
      expect(mcpService.updateAlerts).toHaveBeenCalledWith(
        expect.any(Array),
        alertMapper,
      );
    });

    it('should process multiple alerts and call updateAlerts once', async () => {
      const mockAlerts = [
        createMockInventoryAlert({ id: 'alert-1', inventoryId: 'inv-1' }),
      ];

      const message = {
        content: Buffer.from(JSON.stringify(mockAlerts)),
        fields: {},
        properties: {},
      };

      await service.handleAlertUpdate(message);

      expect(mcpService.updateAlerts).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.updateAlerts.mock
        .calls[0][0] as InventoryAlert[];
      expect(calledWith).toHaveLength(1);
      expect(calledWith[0].id).toBe(mockAlerts[0].id);
      expect(mcpService.updateAlerts).toHaveBeenCalledWith(
        expect.any(Array),
        alertMapper,
      );
    });

    it('should return early if content is empty array', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
        fields: {},
        properties: {},
      };

      await service.handleAlertUpdate(message);

      expect(mcpService.updateAlerts).not.toHaveBeenCalled();
    });

    it('should throw error if updateAlerts fails', async () => {
      const mockAlert = createMockInventoryAlert();

      const error = new Error('Update failed');
      mcpService.updateAlerts.mockRejectedValueOnce(error);

      const message = {
        content: Buffer.from(JSON.stringify([mockAlert])),
        fields: {},
        properties: {},
      };

      await expect(service.handleAlertUpdate(message)).rejects.toThrow(error);
      expect(mcpService.updateAlerts).toHaveBeenCalledTimes(1);
    });
  });

  describe('handleSoftwareCreate', () => {
    it('should process single inventory and call pushSoftware', async () => {
      const mockInventory = createMockInventory();

      const message = {
        content: Buffer.from(JSON.stringify([mockInventory])),
        fields: {},
        properties: {},
      };

      await service.handleSoftwareCreate(message);

      expect(mcpService.pushSoftware).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.pushSoftware.mock
        .calls[0][0] as Inventory[];
      expect(calledWith).toHaveLength(1);
      expect(calledWith[0].id).toBe(mockInventory.id);
      expect(mcpService.pushSoftware).toHaveBeenCalledWith(
        expect.any(Array),
        softwareMapper,
        CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM,
      );
    });

    it('should process multiple inventories and call pushSoftware once', async () => {
      const mockInventories = [
        createMockInventory({ id: 'inv-1' }),
        createMockInventory({ id: 'inv-2' }),
      ];

      const message = {
        content: Buffer.from(JSON.stringify(mockInventories)),
        fields: {},
        properties: {},
      };

      await service.handleSoftwareCreate(message);

      expect(mcpService.pushSoftware).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.pushSoftware.mock
        .calls[0][0] as Inventory[];
      expect(calledWith).toHaveLength(2);
      expect(calledWith[0].id).toBe(mockInventories[0].id);
      expect(calledWith[1].id).toBe(mockInventories[1].id);
      expect(mcpService.pushSoftware).toHaveBeenCalledWith(
        expect.any(Array),
        softwareMapper,
        CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM,
      );
    });

    it('should return early if content is empty array', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
        fields: {},
        properties: {},
      };

      await service.handleSoftwareCreate(message);

      expect(mcpService.pushSoftware).not.toHaveBeenCalled();
    });

    it('should throw error if pushSoftware fails', async () => {
      const mockInventory = createMockInventory();

      const error = new Error('Push failed');
      mcpService.pushSoftware.mockRejectedValueOnce(error);

      const message = {
        content: Buffer.from(JSON.stringify([mockInventory])),
        fields: {},
        properties: {},
      };

      await expect(service.handleSoftwareCreate(message)).rejects.toThrow(
        error,
      );
      expect(mcpService.pushSoftware).toHaveBeenCalledTimes(1);
    });
  });

  describe('handleSoftwareUpdate', () => {
    it('should process single inventory and call updateSoftware', async () => {
      const mockInventory = createMockInventory({
        status: INVENTORY_STATUS.CHECKED,
      });

      const message = {
        content: Buffer.from(JSON.stringify([mockInventory])),
        fields: {},
        properties: {},
      };

      await service.handleSoftwareUpdate(message);

      expect(mcpService.updateSoftware).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.updateSoftware.mock
        .calls[0][0] as Inventory[];
      expect(calledWith).toHaveLength(1);
      expect(calledWith[0].id).toBe(mockInventory.id);
      expect(mcpService.updateSoftware).toHaveBeenCalledWith(
        expect.any(Array),
        softwareMapper,
        CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM,
      );
    });

    it('should return early if content is empty array', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
        fields: {},
        properties: {},
      };

      await service.handleSoftwareUpdate(message);

      expect(mcpService.updateSoftware).not.toHaveBeenCalled();
    });

    it('should throw error if updateSoftware fails', async () => {
      const mockInventory = createMockInventory();

      const error = new Error('Update failed');
      mcpService.updateSoftware.mockRejectedValueOnce(error);

      const message = {
        content: Buffer.from(JSON.stringify([mockInventory])),
        fields: {},
        properties: {},
      };

      await expect(service.handleSoftwareUpdate(message)).rejects.toThrow(
        error,
      );
      expect(mcpService.updateSoftware).toHaveBeenCalledTimes(1);
    });
  });

  describe('handleSoftwareDelete', () => {
    it('should process single inventory and call deleteSoftware', async () => {
      const mockInventory = createMockInventory({
        status: INVENTORY_STATUS.EXPIRED,
        enable_reminder: false,
      });

      const message = {
        content: Buffer.from(JSON.stringify([mockInventory])),
        fields: {},
        properties: {},
      };

      await service.handleSoftwareDelete(message);

      expect(mcpService.deleteSoftware).toHaveBeenCalledTimes(1);
      const calledWith = mcpService.deleteSoftware.mock
        .calls[0][0] as Inventory[];
      expect(calledWith).toHaveLength(1);
      expect(calledWith[0].id).toBe(mockInventory.id);
      expect(mcpService.deleteSoftware).toHaveBeenCalledWith(
        expect.any(Array),
        softwareMapper,
        CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM,
      );
    });

    it('should return early if content is empty array', async () => {
      const message = {
        content: Buffer.from(JSON.stringify([])),
        fields: {},
        properties: {},
      };

      await service.handleSoftwareDelete(message);

      expect(mcpService.deleteSoftware).not.toHaveBeenCalled();
    });

    it('should throw error if deleteSoftware fails', async () => {
      const mockInventory = createMockInventory();

      const error = new Error('Delete failed');
      mcpService.deleteSoftware.mockRejectedValueOnce(error);

      const message = {
        content: Buffer.from(JSON.stringify([mockInventory])),
        fields: {},
        properties: {},
      };

      await expect(service.handleSoftwareDelete(message)).rejects.toThrow(
        error,
      );
      expect(mcpService.deleteSoftware).toHaveBeenCalledTimes(1);
    });
  });

  describe('handleDeviceCreate/Update/Delete', () => {
    it('should log warning when handleDeviceCreate is called', async () => {
      const loggerSpy = jest.spyOn(service['logger'], 'warn');

      await service.handleDeviceCreate();

      expect(loggerSpy).toHaveBeenCalledWith(
        'handleDeviceCreate called on software module - this should not happen',
      );
    });

    it('should log warning when handleDeviceUpdate is called', async () => {
      const loggerSpy = jest.spyOn(service['logger'], 'warn');

      await service.handleDeviceUpdate();

      expect(loggerSpy).toHaveBeenCalledWith(
        'handleDeviceUpdate called on software module - this should not happen',
      );
    });

    it('should log warning when handleDeviceDelete is called', async () => {
      const loggerSpy = jest.spyOn(service['logger'], 'warn');

      await service.handleDeviceDelete();

      expect(loggerSpy).toHaveBeenCalledWith(
        'handleDeviceDelete called on software module - this should not happen',
      );
    });
  });
});
