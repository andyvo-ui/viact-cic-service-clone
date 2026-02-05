import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Inventory from '../entities/inventory.entity';
import InventoryCertificate from '../entities/inventory-certificate.entity';
import { McpSoftwareMapper } from '../../mcp/interfaces/mcp-software-mapper.interface';
import {
  McpSoftware,
  McpSoftwareDelete,
  McpSoftwareUpdate,
} from '../../mcp/interfaces/mcp-software.interface';
import { CompanyService } from '../../company/services/company.service';
import { CicSoftwareCategory } from '../../mcp/enums/software-category.enum';
import {
  mapInventoryStatusToDeviceStatus,
  mapInventoryStatusToCheckStatus,
  calculateCertificateStatus,
  formatDate,
  mapCategoryToType,
  mapCategoryToMachineType,
} from '../constants';
import { ObjectMapping } from '../../objects-mapping/models/object_mapping.model';
import { formatTimestampWithTimezone } from '../../../common/utils/timestamp.util';

@Injectable()
export class PlantToolSoftwareMapper implements McpSoftwareMapper<
  Inventory[] | Inventory
> {
  private readonly logger = new Logger(PlantToolSoftwareMapper.name);

  constructor(
    @InjectModel(ObjectMapping)
    private readonly objectMappingRepository: typeof ObjectMapping,
    @InjectModel(InventoryCertificate)
    private readonly inventoryCertificateRepository: typeof InventoryCertificate,
    private readonly companyService: CompanyService,
  ) {}

  async toCreate(source: Inventory[] | Inventory): Promise<McpSoftware[]> {
    const inventories = Array.isArray(source) ? source : [source];
    const companyCodes = inventories.map((inv) => inv.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );

    const inventoryIds = inventories.map((inv) => inv.id);
    const objectMappings =
      await this.getObjectMappingsByInventoryIds(inventoryIds);
    const certificates = await this.getCertificatesByInventories(inventories);

    return inventories.map((inventory) =>
      this.mapInventoryToMcpSoftware(
        inventory,
        companyMapping,
        objectMappings[inventory.id],
        certificates[inventory.id] || [],
      ),
    );
  }

  async toUpdate(
    source: Inventory[] | Inventory,
  ): Promise<McpSoftwareUpdate[]> {
    const inventories = Array.isArray(source) ? source : [source];
    const companyCodes = inventories.map((inv) => inv.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );

    const inventoryIds = inventories.map((inv) => inv.id);
    const objectMappings =
      await this.getObjectMappingsByInventoryIds(inventoryIds);

    // Batch get certificates for all inventories
    const certificates = await this.getCertificatesByInventories(inventories);

    return inventories.map((inventory) => {
      const software = this.mapInventoryToMcpSoftware(
        inventory,
        companyMapping,
        objectMappings[inventory.id],
        certificates[inventory.id] || [],
      );
      const { pushAt, ...rest } = software;

      // CMP does not allow longitude and latitude in plantToolProperties for update
      // Remove them from plantToolProperties if present
      if (
        rest.plantToolProperties &&
        typeof rest.plantToolProperties === 'object'
      ) {
        const plantToolProps = rest.plantToolProperties as Record<
          string,
          unknown
        >;
        const { longitude, latitude, ...plantToolPropsWithoutCoords } =
          plantToolProps;
        rest.plantToolProperties = plantToolPropsWithoutCoords;
      }

      return {
        ...rest,
        id: String(inventory.equipmentId),
      };
    });
  }

  async toDelete(
    source: Inventory[] | Inventory,
  ): Promise<McpSoftwareDelete[]> {
    const inventories = Array.isArray(source) ? source : [source];
    const companyCodes = inventories.map((inv) => inv.company_code);
    const companyMapping =
      await this.companyService.findAndMapCompanyCodeWithCicSiteId(
        companyCodes,
      );

    return inventories.map((inventory) => {
      const siteId = inventory.company_code;
      const cicSiteId = companyMapping[siteId]?.cicSiteId;

      return {
        category4S: CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM,
        siteId,
        cicSiteId,
        id: String(inventory.equipmentId),
        plantToolProperties: {
          machineId: inventory.equipmentId,
        },
      };
    });
  }

  private async getObjectMappingsByInventoryIds(
    inventoryIds: string[],
  ): Promise<Record<string, ObjectMapping>> {
    const mappings = await this.objectMappingRepository.findAll({
      where: {
        object_id: inventoryIds,
        object_type: 'digital_tracking',
      },
    });

    return mappings.reduce(
      (acc, mapping) => {
        acc[mapping.object_id] = mapping;
        return acc;
      },
      {} as Record<string, ObjectMapping>,
    );
  }

  /**
   * Batch load certificates for multiple inventories
   * @param inventories Array of inventory entities
   * @returns Map of inventoryId -> certificates array
   */
  private async getCertificatesByInventories(
    inventories: Inventory[],
  ): Promise<Record<string, InventoryCertificate[]>> {
    const allDocumentIds: string[] = [];
    const inventoryIdToDocumentIds: Record<string, string[]> = {};

    for (const inventory of inventories) {
      const documentIdsRaw =
        (inventory.getDataValue?.('document_ids') as
          | string
          | string[]
          | null
          | undefined) || inventory.document_ids;

      let documentIds: string[] = [];
      if (Array.isArray(documentIdsRaw)) {
        documentIds = documentIdsRaw;
      } else if (typeof documentIdsRaw === 'string') {
        try {
          documentIds = JSON.parse(documentIdsRaw) as string[];
        } catch {
          this.logger.warn(
            `Failed to parse document_ids for inventory ${inventory.id}`,
          );
        }
      }

      if (documentIds.length > 0) {
        allDocumentIds.push(...documentIds);
        inventoryIdToDocumentIds[inventory.id] = documentIds;
      }
    }

    if (allDocumentIds.length === 0) {
      return {};
    }

    const certificates = await this.inventoryCertificateRepository.findAll({
      where: {
        id: allDocumentIds,
      },
    });

    const certificateMap = certificates.reduce(
      (acc, cert) => {
        acc[cert.id] = cert;
        return acc;
      },
      {} as Record<string, InventoryCertificate>,
    );

    const result: Record<string, InventoryCertificate[]> = {};
    for (const [inventoryId, documentIds] of Object.entries(
      inventoryIdToDocumentIds,
    )) {
      const certs = documentIds
        .map((docId) => certificateMap[docId])
        .filter((cert): cert is InventoryCertificate => cert !== undefined);

      result[inventoryId] = certs;

      if (certs.length === 0 && documentIds.length > 0) {
        this.logger.warn(
          `Inventory ${inventoryId} has document_ids but no certificates found in DB`,
        );
      }
    }

    return result;
  }

  private mapInventoryToMcpSoftware(
    inventory: Inventory,
    companyMapping: { [key: string]: { siteId: string; cicSiteId?: number } },
    objectMapping?: ObjectMapping,
    certificates: InventoryCertificate[] = [],
  ): McpSoftware {
    const siteId = inventory.company_code;
    const equipmentId = inventory.equipmentId;
    const cicSiteId = companyMapping[siteId]?.cicSiteId;

    const certFromRaw =
      inventory.cert_from ??
      (inventory.getDataValue?.('cert_from') as
        | Date
        | string
        | null
        | undefined) ??
      null;
    const certToRaw =
      inventory.cert_to ??
      (inventory.getDataValue?.('cert_to') as
        | Date
        | string
        | null
        | undefined) ??
      null;

    const certFrom = certFromRaw
      ? typeof certFromRaw === 'string'
        ? new Date(certFromRaw)
        : certFromRaw
      : null;
    const certTo = certToRaw
      ? typeof certToRaw === 'string'
        ? new Date(certToRaw)
        : certToRaw
      : null;

    if (
      !equipmentId ||
      (typeof equipmentId === 'string' && equipmentId.trim() === '')
    ) {
      throw new Error(
        `Inventory ${inventory.id} is missing required equipmentId (current value: ${equipmentId}, type: ${typeof equipmentId})`,
      );
    }
    if (!siteId || (typeof siteId === 'string' && siteId.trim() === '')) {
      throw new Error(
        `Inventory ${inventory.id} is missing required company_code (current value: ${siteId}, type: ${typeof siteId})`,
      );
    }

    const finalSiteId = String(siteId);
    const finalMachineId = String(equipmentId);

    const longitude =
      objectMapping?.longitude ?? inventory.longitude ?? undefined;
    const latitude = objectMapping?.latitude ?? inventory.latitude ?? undefined;

    const firstCertificate = certificates.length > 0 ? certificates[0] : null;
    let imageUrl: string | null = null;

    if (firstCertificate) {
      imageUrl =
        (firstCertificate.getDataValue?.('url') as string | null | undefined) ||
        firstCertificate.url ||
        null;
    }

    const toISOStringWithTimezone = (
      date: Date | string | null | undefined,
    ): string => {
      const formatted = formatTimestampWithTimezone(date);
      return (
        formatted ||
        formatTimestampWithTimezone(new Date()) ||
        new Date().toISOString()
      );
    };

    const updatedAt =
      inventory.updated_at instanceof Date
        ? inventory.updated_at
        : typeof inventory.updated_at === 'string'
          ? new Date(inventory.updated_at)
          : inventory.updated_at || new Date();
    const createdAt =
      inventory.created_at instanceof Date
        ? inventory.created_at
        : typeof inventory.created_at === 'string'
          ? new Date(inventory.created_at)
          : inventory.created_at || new Date();

    return {
      category4S: CicSoftwareCategory.DIGITALISED_TRACKING_SYSTEM,
      siteId: finalSiteId,
      cicSiteId,
      pushAt: toISOStringWithTimezone(updatedAt),

      plantToolProperties: {
        deviceSn: finalMachineId,
        machineId: finalMachineId,
        deviceStatus: mapInventoryStatusToDeviceStatus(inventory.status),
        machineType: mapCategoryToMachineType(inventory.category),
        type: mapCategoryToType(inventory.category),
        checkStatus: mapInventoryStatusToCheckStatus(inventory.status),

        certificateNumber: 'N/A',
        certificateStartDate: formatDate(certFrom) || '1970-01-01',
        certificateEndDate: formatDate(certTo) || '1970-01-01',
        certificateStatus: calculateCertificateStatus(certTo),

        entryDate: formatDate(createdAt) || '1970-01-01',
        departureDate: '1970-01-01',
        createTime:
          toISOStringWithTimezone(createdAt) || '1970-01-01T00:00:00Z',

        operators: 'N/A',
        imageUrl: imageUrl || 'N/A',
        model: 'N/A',
        safeLoad: 'N/A',
        brand: 'N/A',
        voltage: 0,
        manufacturer: 'N/A',
        manufactureDate: '1970-01-01',
        inspectorId: 0,
        inspectorName: 'N/A',
        creator: 'N/A',

        ...(longitude !== undefined && { longitude }),
        ...(latitude !== undefined && { latitude }),
      },

      additionalProperties: {
        qrCode: inventory.id,
        locationDesc: this.buildLocationDesc(objectMapping) || 'N/A',
        remark: 'N/A',
        size: 'N/A',
        operationManual: 'N/A',
      },
    };
  }

  /**
   * Transform to PUSH format (for MCP API)
   * Uses plantToolProperties (not softwareProperties) and includes additionalProperties
   */
  async toPush(source: Inventory[] | Inventory): Promise<McpSoftware[]> {
    const software = await this.toCreate(source);

    return software.map((item) => {
      const { pushAt, ...rest } = item;
      return { ...rest };
    });
  }

  private buildLocationDesc(objectMapping?: ObjectMapping): string | null {
    if (!objectMapping) return null;

    if (objectMapping.parent_type) {
      return `${objectMapping.parent_type}`;
    }

    return null;
  }
}
