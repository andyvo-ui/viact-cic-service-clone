import { CicDeviceCategory } from './device-category.enum';

export const CATEGORY_SHORT_CODE_MAP: Record<CicDeviceCategory, string> = {
  [CicDeviceCategory.AI_MONITORING]: 'AM',
  [CicDeviceCategory.SMART_MONITORING_DEVICE]: 'SM',
  [CicDeviceCategory.TOWER_CRANE]: 'TC',
  [CicDeviceCategory.MOBILE_PLANT_OPERATION]: 'MP',
  [CicDeviceCategory.CONFINED_SPACE]: 'CS',
  [CicDeviceCategory.LOCK_KEY]: 'LK',
  [CicDeviceCategory.SCAFFOLD_COUPLER]: 'SC',
  [CicDeviceCategory.MEWP]: 'MW',
  [CicDeviceCategory.OTHERS]: 'OT',
  [CicDeviceCategory.SMART_GATE]: 'SG',
  [CicDeviceCategory.DIGITALISED_TRACKING_SYSTEM]: 'DT',
};
