import { CicSoftwareCategory } from '../enums/software-category.enum';
import { EPermitStatus } from '../enums/epermit-status.enum';
import { McpBaseData } from './mcp-alert.interface';

/**
 * Generic software properties - can be epermitProperties, plantToolProperties, trainingProperties, etc.
 * The key is dynamic based on the software type (e.g., 'epermitProperties' for e-permit)
 */
export type McpSoftwareProperties = Record<string, unknown>;

/**
 * Software create item - used for POST /api/v1/software/{category4S}
 * The properties object key is dynamic (epermitProperties, plantToolProperties, etc.)
 */
export interface McpSoftware extends McpBaseData {
  category4S: CicSoftwareCategory; // Override to be more specific for software
  [key: string]: unknown; // Allow dynamic property keys like epermitProperties, plantToolProperties
}

/**
 * Software update item - used for PATCH /api/v1/software/{category4S}/{id}
 * Contains the software-specific ID (epermitId, machineId, trainingId)
 */
export interface McpSoftwareUpdate extends McpBaseData {
  category4S: CicSoftwareCategory; // Override to be more specific for software
  id: string; // epermitId, machineId, trainingId, etc.
  [key: string]: unknown; // Allow dynamic property keys like epermitProperties, plantToolProperties
}

/**
 * Software delete item - used for DELETE /api/v1/software/{category4S}/{id}
 */
export interface McpSoftwareDelete extends McpBaseData {
  category4S: CicSoftwareCategory; // Override to be more specific for software
  id: string; // epermitId, machineId, trainingId, etc.
  [key: string]: unknown;
}

/**
 * E-Permit specific properties (Appendix C aligned)
 */
export interface EPermitProperties {
  epermitId?: string;
  epermitName: string;
  epermitUrl: string;
  epermitStatus: EPermitStatus;
  expirationTime: string; // ISO 8601 format
  createTime: string; // ISO 8601 format
}

/**
 * Plant/Tool properties for digitalized-tracking-system (Appendix C aligned)
 */
export interface PlantToolProperties {
  deviceSn: string;
  deviceStatus?: number;
  machineId: string;
  machineType: number;
  type: number;
  operators?: string;
  entryDate?: string;
  departureDate?: string;
  checkStatus?: number;
  imageUrl?: string;
  model?: string;
  safeLoad?: string;
  brand?: string;
  voltage?: number;
  manufacturer?: string;
  manufactureDate?: string;
  certificateNumber?: string;
  certificateStartDate?: string;
  certificateEndDate?: string;
  certificateStatus?: number;
  inspectorId?: number;
  inspectorName?: string;
  creator?: string;
  createTime?: string;
}
