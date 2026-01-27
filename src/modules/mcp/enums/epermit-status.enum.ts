/**
 * E-Permit status enum aligned with CIC SSSS API Framework Baseline v0.12.
 *
 * Source: docs/cic_software.md (`epermitStatus` enum)
 */
export enum EPermitStatus {
  APPLIED_FOR = 1,
  UNDER_APPROVAL = 2,
  EFFECTIVE = 3,
  CANCELLED = 4,
  EXPIRED_NOT_CANCELLED = 5,
  DRAFT = 6,
  PENDING = 7,
  APPROVED = 8,
  REJECTED = 9,
  IN_REVISION = 10,
  ON_HOLD = 11,
  COMPLETED = 12,
  ARCHIVED = 13,
}
