/**
 * Software Data interfaces for CIC MCP integration
 * Based on CIC SSSS API Framework - Software Data Field (Appendix C)
 */

import { CicSoftwareCategory } from '../enums/software-category.enum';

/**
 * Base data structure for software payloads
 * Similar to McpBaseData but uses CicSoftwareCategory instead of CicDeviceCategory
 * Note: Software ID is in properties (epermitProperties.epermitId, plantToolProperties.machineId, etc.)
 * Not at top level according to CIC docs
 */
export interface McpSoftwareBaseData {
  category4S: CicSoftwareCategory;
  siteId: string;
  cicSiteId?: number;
}

/**
 * E-Permit Properties
 * For category4S: e-permit
 * Based on CIC SSSS API Software Data Field Table
 */
export interface McpEPermitProperties {
  epermitId: string;
  epermitName: string;
  epermitUrl: string;
  epermitStatus: number; // 1-13 status codes
  expirationTime: string; // ISO 8601
  createTime: string; // ISO 8601
}

/**
 * Plant Tool Properties
 * For category4S: digitalised-tracking-system
 * Based on CIC SSSS API Framework - Software Data Field (Appendix C)
 * Page 119-121
 */
export interface McpPlantToolProperties {
  // Key Fields (from docs)
  siteId: string;
  cicSiteId?: number;

  // Device/Machine identifiers
  deviceSn?: string; // Serial number of the device by solution vendor (e.g., SN123456)
  machineId?: string; // Machine ID (e.g., M001) - primary identifier for plant tools
  deviceStatus?: number; // Status of the device
  machineType?: number; // Type of machine (1=Loader, 2=Crane, etc.)
  type?: number; // Specific type of equipment (1=Forklift, etc.)

  // Operators and dates
  operators?: string | null; // Names of operators, comma-separated (e.g., John, Mike)
  entryDate?: string | null; // Device entry date and time (ISO 8601, e.g., 2023-11-19T12:00:00+08:00)
  departureDate?: string | null; // Device departure date and time (ISO 8601, e.g., 2023-11-19T12:00:00+08:00)
  checkStatus?: number; // Device inspection status (0=Pending, 1=Passed, 2=Failed)

  // Device details
  imageUrl?: string | null; // URL for the tool image (e.g., http://example.com/image.jpg)
  model?: string | null; // Model of the device (e.g., Model Z1)
  safeLoad?: string | null; // Mechanical load limit
  brand?: string | null; // Brand of the device (e.g., BrandName)
  voltage?: number | null; // Voltage specification (1=110V, 2=220V, 3=380V, 4=rechargeable)
  manufacturer?: string | null; // Manufacturer name (e.g., Company Inc)
  manufactureDate?: string | null; // Date the device was manufactured (ISO 8601, YYYY-MM-DD)

  // Certificate information
  certificateNumber?: string | null; // Certificate number (e.g., CERT-123456)
  certificateStartDate?: string | null; // Start date of the certificate (ISO 8601, YYYY-MM-DD)
  certificateEndDate?: string | null; // End date of the certificate (ISO 8601, YYYY-MM-DD)
  certificateStatus?: number; // Certificate status (0=normal, 1=Expired, 2=Expires in 7 days, 3=Expires in 30 days, 4=Expires in half a year, 5=Expires in 1 year)

  // Inspector and creator
  inspectorId?: number | null; // ID of the inspector
  inspectorName?: string | null; // Name of the inspector (e.g., Inspector John)
  creator?: string | null; // Name of the creator (e.g., Creator Name)
  createTime?: string; // Creation date and time of the record (ISO 8601, e.g., 2023-11-19T12:00:00+08:00)

  // Location
  longitude?: number;
  latitude?: number;
}

/**
 * VR Training Properties
 * For category4S: vr-training
 * Placeholder for future implementation
 */
export interface McpVrTrainingProperties {
  trainingId: string;
  trainingName?: string;
  // Add more fields as needed when requirements are available
  [key: string]: any;
}

/**
 * Generic Software Properties (fallback)
 * Used when specific type properties are not defined
 */
export interface McpSoftwareProperties {
  [key: string]: any;
}

/**
 * Additional properties for software data
 */
export interface McpSoftwareAdditionalProperties {
  qrCode?: string | null;
  size?: string | null;
  operationManual?: string | null;
  locationDesc?: string | null;
  remark?: string | null;

  // Extensible for other software types
  [key: string]: any;
}
/**
 * Complete Software data structure for CREATE operation
 * Based on CIC SSSS API Framework - Software-004 Response
 *
 * Response structure:
 * - Top level: siteId, cicSiteId, category4S, pushAt
 * - softwareProperties: Contains data based on category4S
 *   - e-permit: epermitProperties data
 *   - digitalised-tracking-system: plantToolProperties data
 *   - vr-training: vrTrainingProperties data
 */
export interface McpSoftware extends McpSoftwareBaseData {
  pushAt: string;
  // softwareProperties contains the actual data based on category4S
  // For e-permit: contains McpEPermitProperties
  // For digitalised-tracking-system: contains McpPlantToolProperties
  // For vr-training: contains McpVrTrainingProperties
  softwareProperties:
    | McpEPermitProperties
    | McpPlantToolProperties
    | McpVrTrainingProperties
    | McpSoftwareProperties;
  additionalProperties?: McpSoftwareAdditionalProperties;
}

/**
 * Software data structure for UPDATE operation
 */
export interface McpSoftwareUpdate extends McpSoftwareBaseData {
  pushAt?: string;
  softwareProperties?: Partial<
    | McpEPermitProperties
    | McpPlantToolProperties
    | McpVrTrainingProperties
    | McpSoftwareProperties
  >;
  additionalProperties?: Partial<McpSoftwareAdditionalProperties>;
}

/**
 * Software data structure for DELETE operation
 * Software ID is extracted from properties by getSoftwareId() method
 * For digitalised-tracking-system: softwareProperties.machineId
 * For e-permit: softwareProperties.epermitId
 * For vr-training: softwareProperties.trainingId
 */
export interface McpSoftwareDelete extends McpSoftwareBaseData {
  siteId: string;
  // Software ID is in softwareProperties, not at top level
  // getSoftwareId() will extract from softwareProperties based on category4S
}
