/**
 * MEWP Alert Type Codes
 * According to CIC documentation
 */
export enum MewpAlertType {
  /**
   * Low battery
   */
  LOW_BATTERY = 'low-battery',

  /**
   * Any obstacles around and above the MEWP
   */
  OBSTACLES = 'obstacles',

  /**
   * Stop at top
   */
  STOP_AT_TOP = 'stop-at-top',

  /**
   * Others
   */
  OTHERS = 'others',
}
