import { BadRequestException } from '@nestjs/common';
import { CicDeviceCategory } from '../mcp/enums/device-category.enum';
import { CATEGORY_SHORT_CODE_MAP } from '../mcp/enums/device-category-short.enum';

const SHORT_CODE_CATEGORY_MAP: Record<string, CicDeviceCategory> =
  Object.entries(CATEGORY_SHORT_CODE_MAP).reduce(
    (acc, [category, shortCode]) => {
      acc[shortCode] = category as CicDeviceCategory;
      return acc;
    },
    {} as Record<string, CicDeviceCategory>,
  );

/**
 * Encode deviceSn with category so caller can route to the right data source.
 * Format: `${shortCode}.${deviceSn}`
 */
export function encodeDeviceSn(
  category4S: CicDeviceCategory,
  deviceSn: string,
): string {
  if (!category4S || !deviceSn) {
    throw new BadRequestException('category4S and deviceSn are required');
  }
  const shortCode = CATEGORY_SHORT_CODE_MAP[category4S];
  if (!shortCode) {
    throw new BadRequestException(`Unsupported category4S: ${category4S}`);
  }
  return `${shortCode}.${deviceSn}`;
}

/**
 * Decode encoded deviceSn back to category4S and raw deviceSn.
 */
export function decodeDeviceSn(encoded: string): {
  category4S: CicDeviceCategory;
  deviceSn: string;
} {
  if (!encoded) {
    throw new BadRequestException('Invalid encoded deviceSn');
  }

  const delimiterIndex = encoded.indexOf('.');
  if (delimiterIndex <= 0 || delimiterIndex === encoded.length - 1) {
    throw new BadRequestException('Invalid encoded deviceSn format');
  }

  const shortCode = encoded.slice(0, delimiterIndex);
  const deviceSn = encoded.slice(delimiterIndex + 1);
  const category4S = SHORT_CODE_CATEGORY_MAP[shortCode];

  if (!category4S) {
    throw new BadRequestException(
      `Unknown category4S short code in deviceSn: ${shortCode}`,
    );
  }
  if (!deviceSn) {
    throw new BadRequestException('deviceSn is missing in encoded value');
  }

  return { category4S, deviceSn };
}
