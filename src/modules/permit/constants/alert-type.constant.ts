/**
 * Permit Alert Types for CIC MCP Integration
 *
 * Maps permit lifecycle events to standardized alert type codes.
 * These codes are sent to the MCP API in the alertType field.
 */
export enum PermitAlertType {
  /**
   * Permit has expired (valid_end_time passed)
   * Alert Level: CRITICAL (2)
   */
  EXPIRATION = 'expiration',

  /**
   * Permit status changed (e.g., active → suspended)
   * Alert Level: MAJOR (1)
   */
  STATUS_CHANGE = 'status_change',

  /**
   * Other permit events not covered by specific types
   * Alert Level: NOTIFICATION (0)
   */
  OTHERS = 'others',
}
