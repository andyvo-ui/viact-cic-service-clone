/**
 * Define Enum values for CIC Permit status
 * Reference: 20.1 SW-PTW-001 Request body status
 */
export enum CicPermitStatus {
  APPLIED_FOR = 1, // Applied for
  UNDER_APPROVAL = 2, // Under approval
  EFFECTIVE = 3, // Effective
  CANCELLED = 4, // Cancelled
  EXPIRED_NOT_CANCELLED = 5, // Expired but not cancelled
}

export enum CicPermitAlertLevel {
  NOTIFICATION = 0,
  MAJOR = 1,
  CRITICAL = 2,
}
