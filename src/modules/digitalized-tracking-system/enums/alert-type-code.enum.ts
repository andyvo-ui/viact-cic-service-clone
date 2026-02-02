/**
 * Alert type codes for digitalized tracking system
 * According to CIC documentation
 */
export enum AlertTypeCode {
  /**
   * Failure to inspect within the prescribed time limit
   * Inspection deadline has passed (cert_to expired or overdue maintenance)
   */
  FAILURE_INSPECT_ON_TIME = 'failure-inspect-on-time',

  /**
   * Check reminders
   * Reminder to check before deadline
   */
  CHECK_REMINDERS = 'check-reminders',

  /**
   * Certificate Expiration
   * Certificate has expired
   */
  CERTIFICATE_EXPIRATION = 'certificate-expiration',

  /**
   * Others
   * Other alert types
   */
  OTHERS = 'others',
}

