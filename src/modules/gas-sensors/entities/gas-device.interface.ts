/**
 * Interface for gas meter device data from MySQL
 * Table: gas_meter_devices
 *
 * This is the format of data received from RabbitMQ queue
 * when pushing device data to CMP API (HW-GD-001)
 *
 * Mapping to CIC API HW-GD-001 request:
 * - device_id → deviceSn
 * - company_code → siteId
 * - alias → spaceName (or name if alias is empty)
 * - name → deviceName
 * - created_at/updated_at → pushTime (use updated_at, fallback to created_at)
 *
 * Additional data from object_mapping (via join):
 * - parent_type → locationType (floor=2, else=1)
 * - longitude → metadata.planX (when locationType=2)
 * - latitude → metadata.planY (when locationType=2)
 */
export interface GasDevice {
  device_id: string;
  company_code: string;
  alias: string | null;
  name: string;
  created_at: string | Date;
  updated_at: string | Date;
}

/**
 * Extended interface with object_mapping data
 * Used when device has location mapping information
 */
export interface GasDeviceWithMapping extends GasDevice {
  // From object_mapping table
  parent_type?: string | null;
  longitude?: number | null;
  latitude?: number | null;
}
