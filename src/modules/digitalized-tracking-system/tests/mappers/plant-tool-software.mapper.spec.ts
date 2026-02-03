/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/sequelize';
import { PlantToolSoftwareMapper } from '../../mappers/plant-tool-software.mapper';
import { CompanyService } from '../../../company/services/company.service';
import Inventory, { INVENTORY_STATUS } from '../../entities/inventory.entity';
import InventoryCertificate from '../../entities/inventory-certificate.entity';
import {
  ObjectMapping,
  ObjectType,
} from '../../../objects-mapping/models/object_mapping.model';
import { CicSoftwareCategory } from '../../../mcp/enums/software-category.enum';
import {
  createMockInventory,
  createFutureDate,
  createPastDate,
  createMockObjectMapping,
  createMockInventoryCertificate,
} from '../helpers/mock-factories';

describe('PlantToolSoftwareMapper', () => {
  let mapper: PlantToolSoftwareMapper;
  let objectMappingRepository: jest.Mocked<typeof ObjectMapping>;
  let inventoryCertificateRepository: jest.Mocked<typeof InventoryCertificate>;
  let companyService: jest.Mocked<CompanyService>;

  beforeEach(async () => {
    const mockObjectMappingRepository = {
      findAll: jest.fn(),
    };

    const mockInventoryCertificateRepository = {
      findAll: jest.fn(),
    };

    const mockCompanyService = {
      findAndMapCompanyCodeWithCicSiteId: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlantToolSoftwareMapper,
        {
          provide: getModelToken(ObjectMapping),
          useValue: mockObjectMappingRepository,
        },
        {
          provide: getModelToken(InventoryCertificate),
          useValue: mockInventoryCertificateRepository,
        },
        {
          provide: CompanyService,
          useValue: mockCompanyService,
        },
      ],
    }).compile();

    mapper = module.get<PlantToolSoftwareMapper>(PlantToolSoftwareMapper);
    objectMappingRepository = module.get(getModelToken(ObjectMapping));
    inventoryCertificateRepository = module.get(
      getModelToken(InventoryCertificate),
    );
    companyService = module.get(CompanyService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('toCreate', () => {
    it('should map single inventory to McpSoftware array', async () => {
      const mockInventory = createMockInventory();
      const mockObjectMapping = createMockObjectMapping();

      objectMappingRepository.findAll.mockResolvedValue([mockObjectMapping]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toCreate(mockInventory);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        category4S: CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM,
        siteId: 'XPC',
        cicSiteId: 123,
      });
      expect(result[0].plantToolProperties.deviceSn).toBe('EQ-001');
      expect(result[0].plantToolProperties.machineId).toBe('EQ-001');
      expect(result[0].pushAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    });

    it('should map array of inventories to McpSoftware array', async () => {
      const mockInventories = [
        createMockInventory({ id: 'inv-1', equipmentId: 'EQ-001' }),
        createMockInventory({ id: 'inv-2', equipmentId: 'EQ-002' }),
      ];
      const mockObjectMappings = [
        createMockObjectMapping({ object_id: 'inv-1' }),
        createMockObjectMapping({ object_id: 'inv-2' }),
      ];

      objectMappingRepository.findAll.mockResolvedValue(mockObjectMappings);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toCreate(mockInventories);

      expect(result).toHaveLength(2);
      expect(result[0].plantToolProperties.machineId).toBe('EQ-001');
      expect(result[1].plantToolProperties.machineId).toBe('EQ-002');
    });

    it('should map inventory status to deviceStatus and checkStatus', async () => {
      const mockInventory = createMockInventory({
        status: INVENTORY_STATUS.CHECKED,
      });

      objectMappingRepository.findAll.mockResolvedValue([]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockInventory);

      expect(result[0].plantToolProperties.deviceStatus).toBe(1); // CHECKED -> Active
      expect(result[0].plantToolProperties.checkStatus).toBe(1); // CHECKED -> Passed
    });

    it('should map category to machineType and type', async () => {
      const mockInventory = createMockInventory({
        category: 'forklift',
      });

      objectMappingRepository.findAll.mockResolvedValue([]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockInventory);

      expect(result[0].plantToolProperties.machineType).toBe(1); // forklift -> 1
      expect(result[0].plantToolProperties.type).toBe(1); // forklift -> 1
    });

    it('should calculate certificateStatus from cert_to date', async () => {
      const futureDate = createFutureDate(30); // 30 days from now
      const mockInventory = createMockInventory({
        cert_to: futureDate,
      });

      objectMappingRepository.findAll.mockResolvedValue([]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockInventory);

      // 30 days remaining -> status 3 (Expires in 30 days)
      expect(result[0].plantToolProperties.certificateStatus).toBe(3);
    });

    it('should use certificate imageUrl if available', async () => {
      const mockInventory = createMockInventory({
        document_ids: ['cert-123'],
      });
      const mockCertificate = createMockInventoryCertificate({
        id: 'cert-123',
        url: 'https://example.com/cert.pdf',
      });

      objectMappingRepository.findAll.mockResolvedValue([]);
      inventoryCertificateRepository.findAll.mockResolvedValue([
        mockCertificate,
      ]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockInventory);

      expect(result[0].plantToolProperties.imageUrl).toBe(
        'https://example.com/cert.pdf',
      );
    });

    it('should use objectMapping location if available', async () => {
      const mockInventory = createMockInventory();
      const mockObjectMapping = createMockObjectMapping({
        longitude: 114.1694,
        latitude: 22.3193,
      });

      objectMappingRepository.findAll.mockResolvedValue([mockObjectMapping]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockInventory);

      expect(result[0].plantToolProperties.longitude).toBe(114.1694);
      expect(result[0].plantToolProperties.latitude).toBe(22.3193);
    });

    it('should use inventory location if objectMapping not available', async () => {
      const mockInventory = createMockInventory({
        longitude: 114.2,
        latitude: 22.3,
      });

      objectMappingRepository.findAll.mockResolvedValue([]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockInventory);

      expect(result[0].plantToolProperties.longitude).toBe(114.2);
      expect(result[0].plantToolProperties.latitude).toBe(22.3);
    });

    it('should build locationDesc from objectMapping parent_type', async () => {
      const mockInventory = createMockInventory();
      const mockObjectMapping = createMockObjectMapping({
        parent_type: ObjectType.FLOOR,
      });

      objectMappingRepository.findAll.mockResolvedValue([mockObjectMapping]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockInventory);

      expect(result[0].additionalProperties.locationDesc).toBe('floor');
    });

    it('should default locationDesc to N/A if objectMapping not available', async () => {
      const mockInventory = createMockInventory();

      objectMappingRepository.findAll.mockResolvedValue([]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockInventory);

      expect(result[0].additionalProperties.locationDesc).toBe('N/A');
    });

    it('should include qrCode in additionalProperties', async () => {
      const mockInventory = createMockInventory({ id: 'inv-123' });

      objectMappingRepository.findAll.mockResolvedValue([]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockInventory);

      expect(result[0].additionalProperties.qrCode).toBe('inv-123');
    });

    it('should throw error if equipmentId is missing', async () => {
      const mockInventory = createMockInventory({
        equipmentId: '',
      });

      objectMappingRepository.findAll.mockResolvedValue([]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      await expect(mapper.toCreate(mockInventory)).rejects.toThrow(
        'missing required equipmentId',
      );
    });

    it('should throw error if company_code is missing', async () => {
      const mockInventory = createMockInventory({
        company_code: '',
      });

      objectMappingRepository.findAll.mockResolvedValue([]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      await expect(mapper.toCreate(mockInventory)).rejects.toThrow(
        'missing required company_code',
      );
    });

    it('should handle multiple certificates and use first one', async () => {
      const mockInventory = createMockInventory({
        document_ids: ['cert-1', 'cert-2'],
      });
      const mockCertificates = [
        createMockInventoryCertificate({
          id: 'cert-1',
          url: 'https://example.com/cert1.pdf',
        }),
        createMockInventoryCertificate({
          id: 'cert-2',
          url: 'https://example.com/cert2.pdf',
        }),
      ];

      objectMappingRepository.findAll.mockResolvedValue([]);
      inventoryCertificateRepository.findAll.mockResolvedValue(
        mockCertificates,
      );
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockInventory);

      // Should use first certificate
      expect(result[0].plantToolProperties.imageUrl).toBe(
        'https://example.com/cert1.pdf',
      );
    });

    it('should handle document_ids as JSON string', async () => {
      const mockInventory = createMockInventory();
      // Simulate document_ids stored as JSON string
      mockInventory.document_ids = ['cert-123'] as any;
      mockInventory.getDataValue = jest.fn((key: string) => {
        if (key === 'document_ids') {
          return JSON.stringify(['cert-123']);
        }
        return undefined;
      });

      const mockCertificate = createMockInventoryCertificate({
        id: 'cert-123',
        url: 'https://example.com/cert.pdf',
      });

      objectMappingRepository.findAll.mockResolvedValue([]);
      inventoryCertificateRepository.findAll.mockResolvedValue([
        mockCertificate,
      ]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockInventory);

      expect(result[0].plantToolProperties.imageUrl).toBe(
        'https://example.com/cert.pdf',
      );
    });

    it('should default imageUrl to N/A if no certificate', async () => {
      const mockInventory = createMockInventory();

      objectMappingRepository.findAll.mockResolvedValue([]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockInventory);

      expect(result[0].plantToolProperties.imageUrl).toBe('N/A');
    });

    it('should format dates correctly', async () => {
      const certFrom = new Date('2024-01-01');
      const certTo = new Date('2025-12-31');
      const mockInventory = createMockInventory({
        cert_from: certFrom,
        cert_to: certTo,
      });

      objectMappingRepository.findAll.mockResolvedValue([]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockInventory);

      expect(result[0].plantToolProperties.certificateStartDate).toBe(
        '2024-01-01',
      );
      expect(result[0].plantToolProperties.certificateEndDate).toBe(
        '2025-12-31',
      );
    });

    it('should default dates to 1970-01-01 if null', async () => {
      const mockInventory = createMockInventory({
        cert_from: null,
        cert_to: null,
      });

      objectMappingRepository.findAll.mockResolvedValue([]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockInventory);

      expect(result[0].plantToolProperties.certificateStartDate).toBe(
        '1970-01-01',
      );
      expect(result[0].plantToolProperties.certificateEndDate).toBe(
        '1970-01-01',
      );
    });
  });

  describe('toUpdate', () => {
    it('should map single inventory to McpSoftwareUpdate array', async () => {
      const mockInventory = createMockInventory();
      const mockObjectMapping = createMockObjectMapping();

      objectMappingRepository.findAll.mockResolvedValue([mockObjectMapping]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toUpdate(mockInventory);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        category4S: CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM,
        siteId: 'XPC',
        cicSiteId: 123,
        id: 'EQ-001', // equipmentId as string
      });
      expect(result[0].plantToolProperties).toBeDefined();
      expect(result[0].plantToolProperties.deviceSn).toBe('EQ-001');
      // toUpdate should have plantToolProperties but not pushAt
      expect(result[0]).toHaveProperty('plantToolProperties');
      expect(result[0]).not.toHaveProperty('pushAt');
    });

    it('should map array of inventories to McpSoftwareUpdate array', async () => {
      const mockInventories = [
        createMockInventory({ id: 'inv-1', equipmentId: 'EQ-001' }),
        createMockInventory({ id: 'inv-2', equipmentId: 'EQ-002' }),
      ];

      objectMappingRepository.findAll.mockResolvedValue([]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toUpdate(mockInventories);

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('EQ-001');
      expect(result[1].id).toBe('EQ-002');
    });

    it('should use plantToolProperties in toUpdate', async () => {
      const mockInventory = createMockInventory();

      objectMappingRepository.findAll.mockResolvedValue([]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toUpdate(mockInventory);

      expect(result[0].plantToolProperties).toBeDefined();
      expect(result[0].plantToolProperties.deviceSn).toBe('EQ-001');
      expect(result[0]).toHaveProperty('plantToolProperties');
    });
  });

  describe('toDelete', () => {
    it('should map single inventory to McpSoftwareDelete array', async () => {
      const mockInventory = createMockInventory();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toDelete(mockInventory);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        category4S: CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM,
        siteId: 'XPC',
        cicSiteId: 123,
        id: 'EQ-001',
        plantToolProperties: {
          machineId: 'EQ-001',
        },
      });
    });

    it('should map array of inventories to McpSoftwareDelete array', async () => {
      const mockInventories = [
        createMockInventory({ id: 'inv-1', equipmentId: 'EQ-001' }),
        createMockInventory({ id: 'inv-2', equipmentId: 'EQ-002' }),
      ];

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toDelete(mockInventories);

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('EQ-001');
      expect(result[1].id).toBe('EQ-002');
    });

    it('should use company_code as siteId when mapping not found', async () => {
      const mockInventory = createMockInventory();

      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({});

      const result = await mapper.toDelete(mockInventory);

      expect(result[0].siteId).toBe('XPC');
      expect(result[0].cicSiteId).toBeUndefined();
    });
  });

  describe('toPush', () => {
    it('should map single inventory to McpSoftware array with plantToolProperties', async () => {
      const mockInventory = createMockInventory();
      const mockObjectMapping = createMockObjectMapping();

      objectMappingRepository.findAll.mockResolvedValue([mockObjectMapping]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC', cicSiteId: 123 },
      });

      const result = await mapper.toPush(mockInventory);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        category4S: CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM,
        siteId: 'XPC',
        cicSiteId: 123,
      });
      expect(result[0].plantToolProperties).toBeDefined();
      expect(result[0].plantToolProperties.deviceSn).toBe('EQ-001');
      // toPush should have plantToolProperties but not pushAt
      expect(result[0]).toHaveProperty('plantToolProperties');
      expect(result[0]).not.toHaveProperty('pushAt');
    });

    it('should map array of inventories to McpSoftware array', async () => {
      const mockInventories = [
        createMockInventory({ id: 'inv-1', equipmentId: 'EQ-001' }),
        createMockInventory({ id: 'inv-2', equipmentId: 'EQ-002' }),
      ];

      objectMappingRepository.findAll.mockResolvedValue([]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toPush(mockInventories);

      expect(result).toHaveLength(2);
      expect(result[0].plantToolProperties.machineId).toBe('EQ-001');
      expect(result[1].plantToolProperties.machineId).toBe('EQ-002');
    });
  });

  describe('Edge Cases', () => {
    it('should handle inventory with null cert_from and cert_to', async () => {
      const mockInventory = createMockInventory({
        cert_from: null,
        cert_to: null,
      });

      objectMappingRepository.findAll.mockResolvedValue([]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockInventory);

      expect(result[0].plantToolProperties.certificateStartDate).toBe(
        '1970-01-01',
      );
      expect(result[0].plantToolProperties.certificateEndDate).toBe(
        '1970-01-01',
      );
      expect(result[0].plantToolProperties.certificateStatus).toBe(0); // Normal
    });

    it('should handle expired certificate', async () => {
      const pastDate = createPastDate(10); // 10 days ago
      const mockInventory = createMockInventory({
        cert_to: pastDate,
      });

      objectMappingRepository.findAll.mockResolvedValue([]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockInventory);

      expect(result[0].plantToolProperties.certificateStatus).toBe(1); // Expired
    });

    it('should handle certificate expiring in 7 days', async () => {
      const futureDate = createFutureDate(5); // 5 days from now
      const mockInventory = createMockInventory({
        cert_to: futureDate,
      });

      objectMappingRepository.findAll.mockResolvedValue([]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockInventory);

      expect(result[0].plantToolProperties.certificateStatus).toBe(2); // Expires in 7 days
    });

    it('should handle all inventory statuses correctly', async () => {
      const statuses = [
        INVENTORY_STATUS.CHECKING_REQUIRED,
        INVENTORY_STATUS.CHECKING,
        INVENTORY_STATUS.CHECKED,
        INVENTORY_STATUS.EXPIRED,
        INVENTORY_STATUS.LOST,
      ];

      objectMappingRepository.findAll.mockResolvedValue([]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      for (const status of statuses) {
        const mockInventory = createMockInventory({ status });
        const result = await mapper.toCreate(mockInventory);

        expect(result[0].plantToolProperties.deviceStatus).toBeDefined();
        expect(result[0].plantToolProperties.checkStatus).toBeDefined();
      }
    });

    it('should handle unknown category gracefully', async () => {
      const mockInventory = createMockInventory({
        category: 'unknown_category',
      });

      objectMappingRepository.findAll.mockResolvedValue([]);
      inventoryCertificateRepository.findAll.mockResolvedValue([]);
      companyService.findAndMapCompanyCodeWithCicSiteId.mockResolvedValue({
        XPC: { siteId: 'XPC' },
      });

      const result = await mapper.toCreate(mockInventory);

      expect(result[0].plantToolProperties.machineType).toBe(0); // Default
      expect(result[0].plantToolProperties.type).toBe(0); // Default
    });
  });
});
