# Entity to DTO Mapping Documentation

This document maps the internal Viact system entities (database models) to the API response DTOs (interfaces returned to clients).

## Table of Contents

1. [Permit Entity → CicPermitDto](#1-permit-entity--cicpermitdto)
2. [PermitLog Entity → CicPermitAlertDto](#2-permitlog-entity--cicpermitalertdto)
3. [PermitLog Entity → CicPermitAlertMetadataDto](#3-permitlog-entity--cicpermitalertmetadatadto)

---

## 1. Permit Entity → CicPermitDto

### Entity: `Permit` (Table: `permits`)

| Entity Field     | Type           | Description     | DTO Field        | Notes                                         |
| ---------------- | -------------- | --------------- | ---------------- | --------------------------------------------- |
| `company_code`   | `string`       | Site identifier | `siteId`         | Direct mapping                                |
| `company_code`   | `string`       | Site identifier | `cicSiteId`      | Converted via `stringToNumberBidirectional()` |
| `pId`            | `string`       | Permit ID       | `epermitId`      | Direct mapping                                |
| `name`           | `string`       | Permit name     | `epermitName`    | Direct mapping                                |
| `valid_end_time` | `Date`         | Expiration time | `expirationTime` | Direct mapping                                |
| `created_at`     | `Date`         | Creation time   | `createTime`     | Direct mapping                                |
| `status`         | `PermitStatus` | Permit status   | `status`         | Converted via `permitStatusToCicStatus`       |
| `pId`            | `string`       | Permit ID       | `epermitUrl`     | Generated via `getPermitPdfFile(entity.pId)`  |

### DTO Structure

```typescript
CicPermitDto {
  siteId: string;              // from company_code
  cicSiteId: number;           // from company_code (converted)
  epermitId: string;          // from pId
  epermitName: string;        // from name
  epermitUrl: string;         // from pId (generated URL)
  status: CicPermitStatus;    // from status (converted)
  expirationTime: Date;       // from valid_end_time
  createTime: Date;           // from created_at
}
```

### Status Mapping

| Viact PermitStatus | CIC CicPermitStatus         | Notes                                  |
| ------------------ | --------------------------- | -------------------------------------- |
| `OPEN`             | `APPLIED_FOR` (1)           | Direct mapping                         |
| `WORK_STARTED`     | `UNDER_APPROVAL` (2)        | Direct mapping                         |
| `CLOSED`           | `EFFECTIVE` (3)             | Direct mapping                         |
| `REJECTED`         | `CANCELLED` (4)             | Rejected permit treated as cancelled   |
| `REVOKED`          | `CANCELLED` (4)             | Revoked permit treated as cancelled    |
| `EXPIRED`          | `EXPIRED_NOT_CANCELLED` (5) | Direct mapping                         |
| `DELETED`          | `CANCELLED` (4)             | Deleted permit treated as cancelled    |
| `CANCELLED`        | `CANCELLED` (4)             | Direct mapping                         |
| `EXTENSION`        | `EFFECTIVE` (3)             | Extension means permit is still active |

**Note**: CIC only supports 5 statuses. Some Viact statuses (REJECTED, REVOKED, DELETED) are mapped to `CANCELLED` as they represent invalid/terminated permits. `EXTENSION` is mapped to `EFFECTIVE` as it represents an active permit.

---

## 2. PermitLog Entity → CicPermitAlertDto

### Entity: `PermitLog` (Table: `permit_logs`)

| Entity Field            | Type                        | Description            | DTO Field        | Notes                                                                     |
| ----------------------- | --------------------------- | ---------------------- | ---------------- | ------------------------------------------------------------------------- |
| `id`                    | `string`                    | Log ID (Primary key)   | `alertId`        | Direct mapping                                                            |
| `timestamps`            | `number`                    | Log timestamp          | `pushTime`       | Converted to Date                                                         |
| `timestamps`            | `number`                    | Log timestamp          | `alertTime`      | Converted to Date                                                         |
| `permit.company_code`   | `string`                    | Site identifier        | `siteId`         | From related Permit entity                                                |
| `permit.company_code`   | `string`                    | Site identifier        | `cicSiteId`      | From related Permit entity, converted via `stringToNumberBidirectional()` |
| `permit.pId`            | `string`                    | Permit ID              | `epermitId`      | From related Permit entity                                                |
| `permit.valid_end_time` | `Date`                      | Permit expiration time | `expirationTime` | From related Permit entity                                                |
| `type` + `log`          | `PermitLogTypes` + `object` | Log type and data      | `alertMessage`   | Converted via `getPermitAlertMessage(entity)`                             |
| `created_by_email`      | `string`                    | Creator email          | -                | **Not mapped** (metadata field is not returned in DTO)                    |
| `created_by_name`       | `string`                    | Creator name           | -                | **Not mapped** (metadata field is not returned in DTO)                    |
| -                       | -                           | -                      | `alertLevel`     | Hardcoded to `CicPermitAlertLevel.NOTIFICATION` (0)                       |
| -                       | -                           | -                      | `metadata`       | **Not returned** (field exists in DTO but is not populated)               |

### DTO Structure

```typescript
CicPermitAlertDto {
  siteId: string;              // from permit.company_code
  cicSiteId: number;           // from permit.company_code (converted)
  pushTime: Date;             // from timestamps (converted)
  epermitId: string;         // from permit.pId
  expirationTime: Date;       // from permit.valid_end_time
  alertId: string;            // from id
  alertLevel: number;         // hardcoded: 0 (NOTIFICATION)
  alertMessage: Record<string, string>; // from type + log (converted)
  alertTime: Date;            // from timestamps (converted)
  // metadata?: CicPermitAlertMetadataDto; // NOT RETURNED - field exists in DTO definition but is not populated
}
```

### Alert Message Generation

The `alertMessage` is generated based on the `type` and `log` fields:

| PermitLogTypes       | Alert Message Pattern                              |
| -------------------- | -------------------------------------------------- |
| `CREATE_PERMIT`      | "Permit created"                                   |
| `FILL_IN`            | "Permit form updated: {fields}"                    |
| `SEND_PERMIT`        | "Permit sent to: {receivers}"                      |
| `COMMENT_PERMIT`     | "New comment: {text}"                              |
| `STATUS_CHANGED`     | "Status changed from {from_status} to {to_status}" |
| `CHANGED_VALID_TIME` | "Valid time updated: {start} - {end}"              |
| `CHANGED_LOCATION`   | "Permit location updated: {address}"               |
| `ATTACHMENT`         | "New attachment added: {file_name}"                |
| `REVOKE`             | "Permit revoked ({status})"                        |
| Other                | "Permit activity updated"                          |

All messages are wrapped in a multilingual format:

```typescript
{
  'en-HK': message,
  'zh-HK': message,
  'zh-CN': message
}
```

---

## 3. PermitLog Entity → CicPermitAlertMetadataDto

**Note**: The `metadata` field is **NOT returned** in the API response. The `CicPermitAlertMetadataDto` class exists in the codebase but is not used in the `fromEntity` method of `CicPermitAlertDto`. The mapping code is commented out (line 135 of `cic-permit-alert.dto.ts`).

### Entity: `PermitLog` (Table: `permit_logs`)

| Entity Field       | Type     | Description   | DTO Field                 | Notes                                  |
| ------------------ | -------- | ------------- | ------------------------- | -------------------------------------- |
| `created_by_email` | `string` | Creator email | `notifyRecipient.StaffID` | **Not mapped** - metadata not returned |
| `created_by_name`  | `string` | Creator name  | `notifyRecipient.name`    | **Not mapped** - metadata not returned |
| -                  | -        | -             | `notifyRecipient.phone`   | Not mapped (field doesn't exist in DB) |

### DTO Structure (Reference Only)

The `CicPermitAlertMetadataDto` class is defined but not used:

```typescript
interface ICicPermitAlertNotifyRecipient {
  StaffID: string;    // would map from created_by_email (if used)
  name: string;       // would map from created_by_name (if used)
  phone?: string;     // not mapped (not in database)
}

CicPermitAlertMetadataDto {
  notifyRecipient?: ICicPermitAlertNotifyRecipient;
}
```

**Important**: This DTO structure is for reference only. The `metadata` field is **not populated** and **not returned** in API responses.

---

## Common Transformations

### 1. Site ID Conversion

- **From**: `company_code` (string) in Permit entity
- **To**:
  - `siteId` (string): Direct mapping
  - `cicSiteId` (number): Converted using `stringToNumberBidirectional()`

### 2. Status Conversion

- **From**: `PermitStatus` (enum) in Permit entity
- **To**: `CicPermitStatus` (number enum) converted via `permitStatusToCicStatus` mapping

**Mapping Table**:

- `OPEN` → `APPLIED_FOR` (1)
- `WORK_STARTED` → `UNDER_APPROVAL` (2)
- `CLOSED` → `EFFECTIVE` (3)
- `REJECTED` → `CANCELLED` (4) - Rejected permit treated as cancelled
- `REVOKED` → `CANCELLED` (4) - Revoked permit treated as cancelled
- `EXPIRED` → `EXPIRED_NOT_CANCELLED` (5)
- `DELETED` → `CANCELLED` (4) - Deleted permit treated as cancelled
- `CANCELLED` → `CANCELLED` (4)
- `EXTENSION` → `EFFECTIVE` (3) - Extension means permit is still active

**Note**: CIC only supports 5 statuses (APPLIED_FOR, UNDER_APPROVAL, EFFECTIVE, CANCELLED, EXPIRED_NOT_CANCELLED). All Viact statuses are mapped to these 5 CIC statuses.

### 3. Date Conversions

- Most date fields are converted from `Date` to `Date` in DTOs
- `timestamps` (number) in PermitLog is converted to `Date` for `pushTime` and `alertTime`
- `valid_end_time` and `created_at` are directly mapped as `Date`

### 4. PDF URL Generation

- **From**: `pId` (string) in Permit entity
- **To**: `epermitUrl` (string) generated via `getPermitPdfFile(pId)`
- **Format**: `${APP_URL}/api/v1.0.0/measurementTypes/E_Permit/permit-pdf/${pId}`

### 5. Alert Message Generation

- **From**: `type` (PermitLogTypes) and `log` (object) in PermitLog entity
- **To**: `alertMessage` (Record<string, string>) converted via `getPermitAlertMessage()`
- Messages are generated based on log type and wrapped in multilingual format

---

## Entity Relationships

### Permit Entity Relationships

- **HasMany** `PermitUser` via `permit_id` foreign key
- **HasMany** `PermitLog` via `permit_id` foreign key
- **HasOne** `PermitCategory` (relationship defined but foreign key commented out)

### PermitLog Entity Relationships

- **BelongsTo** `Permit` via `permit_id` foreign key
- When mapping PermitLog to DTOs, related Permit data is accessed via `entity.permit` property

### PermitUser Entity Relationships

- **BelongsTo** `Permit` via `permit_id` foreign key

---

## Notes

1. **Hardcoded Values**:
   - `alertLevel` in `CicPermitAlertDto` is hardcoded to `CicPermitAlertLevel.NOTIFICATION` (0) - no data source yet

2. **Unmapped Fields**:
   - `phone` in `CicPermitAlertMetadataDto.notifyRecipient` - field doesn't exist in database
   - Many Permit entity fields are not mapped to CIC DTOs (e.g., `desc`, `template_id`, `zones`, `form_config`, `form_data`, etc.)

3. **Metadata Field**:
   - `metadata` field in `CicPermitAlertDto` is **NOT returned** in API responses
   - The mapping code is commented out in `fromEntity` method (line 135 of `cic-permit-alert.dto.ts`)
   - `created_by_email` and `created_by_name` fields from `PermitLog` entity are not mapped to any DTO field

4. **Status Mapping**:
   - All Viact `PermitStatus` values are mapped to CIC statuses
   - CIC only supports 5 statuses, so some Viact statuses are mapped to equivalent CIC statuses:
     - `REJECTED`, `REVOKED`, `DELETED` → `CANCELLED` (all represent invalid/terminated permits)
     - `EXTENSION` → `EFFECTIVE` (extension means permit is still active/effective)
   - All permits will be included in CIC responses with appropriate status mapping

5. **Reverse Mapping**:
   - When creating/updating permits from CIC, use `cicStatusToPermitStatus` to convert CIC status to Viact status
   - Function `getViactPermitStatus()` handles the conversion with null/undefined checks

6. **Data Sources**:
   - `Permit`, `PermitLog`, `PermitUser` entities are from PostgreSQL database
   - PDF files are served via external API endpoint (DOT_AI service)

7. **Alert Message Localization**:
   - All alert messages are generated in three languages: `en-HK`, `zh-HK`, `zh-CN`
   - Currently, all languages use the same message text (no actual translation yet)

---

## Last Updated

This document was generated based on the codebase as of the current date. Please update this document when entity or DTO structures change.
