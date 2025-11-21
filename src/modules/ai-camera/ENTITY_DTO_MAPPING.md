# Entity to DTO Mapping Documentation

This document maps the internal Viact system entities (database models) to the API response DTOs (interfaces returned to clients).

## Table of Contents

1. [Monitor Entity → CicAiCameraDto](#1-monitor-entity--cicaicameradto)
2. [Detection Entity → CicAiCameraAlertDto](#2-detection-entity--cicaicameraalertdto)
3. [Detection Entity → CicAiCameraAlertVideoDto](#3-detection-entity--cicaicameraalertvideodto)
4. [Detection Entity → CicAiCameraAlertLicensePlateDto](#4-detection-entity--cicaicameraalertlicenseplatedto)
5. [AiCameraMeasurement → CicAiCameraMeasurementDto](#5-aicamerameasurement--cicaicamerameasurementdto)
6. [Handling Status → CicAiCameraAlertHandlingStatusDto](#6-handling-status--cicaicameraalerthandlingstatusdto)

---

## 1. Monitor Entity → CicAiCameraDto

### Entity: `Monitor` (Table: `monitors`)

| Entity Field     | Type            | Description          | DTO Field               | Notes                                         |
| ---------------- | --------------- | -------------------- | ----------------------- | --------------------------------------------- |
| `id`             | `string` (UUID) | Primary key          | `deviceSn`, `machineId` | Same value for both fields                    |
| `company_code`   | `string`        | Site identifier      | `siteId`                | Direct mapping                                |
| `company_code`   | `string`        | Site identifier      | `cicSiteId`             | Converted via `stringToNumberBidirectional()` |
| `name`           | `string`        | Device name          | `deviceName`            | Direct mapping                                |
| `id`             | `string`        | Primary key          | `machineId`             | Same as `deviceSn`                            |
| `updated_at`     | `Date`          | Last update time     | `pushTime`              | Direct mapping                                |
| `description`    | `string`        | Device description   | `metadata.remark`       | Nested in metadata object                     |
| `connection_uri` | `string`        | Stream URL           | `metadata.streamUrl`    | Nested in metadata object                     |
| `location`       | `string`        | Location description | `metadata.locationDesc` | Nested in metadata object                     |
| -                | -               | -                    | `machineType`           | Hardcoded to `152`                            |

### DTO Structure

```typescript
CicAiCameraDto {
  siteId: string;              // from company_code
  cicSiteId: number;           // from company_code (converted)
  deviceSn: string;            // from id
  deviceName: string;          // from name
  machineType: number;        // hardcoded: 152
  machineId: string;          // from id
  pushTime: string;           // from updated_at
  metadata: {
    remark: string;           // from description
    streamUrl: string;        // from connection_uri
    locationDesc: string;     // from location
  }
}
```

---

## 2. Detection Entity → CicAiCameraAlertDto

### Entity: `Detection` (Table: `detections`)

| Entity Field           | Type     | Description            | DTO Field           | Notes                                                                      |
| ---------------------- | -------- | ---------------------- | ------------------- | -------------------------------------------------------------------------- |
| `id`                   | `string` | Alert ID (Primary key) | `alertId`           | Direct mapping                                                             |
| `timestamp`            | `Date`   | Alert time             | `alertTime`         | Direct mapping                                                             |
| `created_at`           | `Date`   | Record creation time   | `pushTime`          | Direct mapping                                                             |
| `engine`               | `string` | Alert type identifier  | `alertType`         | Converted via `getAlertMessageIdFromEngine()`                              |
| `engine`               | `string` | Alert type identifier  | `alertMessage`      | Converted via `getAlertMessageFromEngine()`                                |
| `image_url`            | `string` | Image URL              | `metadata.imageUrl` | Nested in metadata object                                                  |
| `monitor.id`           | `string` | Device serial number   | `deviceSn`          | From related Monitor entity                                                |
| `monitor.company_code` | `string` | Site identifier        | `siteId`            | From related Monitor entity                                                |
| `monitor.company_code` | `string` | Site identifier        | `cicSiteId`         | From related Monitor entity, converted via `stringToNumberBidirectional()` |
| -                      | -        | -                      | `alertLevel`        | Hardcoded to `0` (no data yet)                                             |

### DTO Structure

```typescript
CicAiCameraAlertDto {
  siteId: string;              // from monitor.company_code
  cicSiteId: number;           // from monitor.company_code (converted)
  deviceSn: string;            // from monitor.id
  pushTime: Date;              // from created_at
  alertId: string;             // from id
  alertLevel: number;          // hardcoded: 0
  alertTime: Date;             // from timestamp
  alertType: number;            // from engine (converted)
  alertMessage: Record<string, string>; // from engine (converted)
  metadata: {
    notifyRecipient?: {        // not mapped yet
      StaffID: string;
      name: string;
      phone: string;
    };
    triggerPersonnel?: string; // not mapped yet
    imageUrl: string;          // from image_url
  }
}
```

---

## 3. Detection Entity → CicAiCameraAlertVideoDto

### Entity: `Detection` (Table: `detections`)

| Entity Field | Type     | Description | DTO Field  | Notes          |
| ------------ | -------- | ----------- | ---------- | -------------- |
| `id`         | `string` | Alert ID    | `alertId`  | Direct mapping |
| `timestamp`  | `Date`   | Alert time  | `pushTime` | Direct mapping |
| `video_url`  | `string` | Video URL   | `videoUrl` | Direct mapping |

### DTO Structure

```typescript
CicAiCameraAlertVideoDto {
  alertId: string;             // from id
  pushTime: Date;              // from timestamp
  videoUrl: string;            // from video_url
}
```

---

## 4. Detection Entity → CicAiCameraAlertLicensePlateDto

### Entity: `Detection` (Table: `detections`)

| Entity Field    | Type     | Description          | DTO Field            | Notes                                        |
| --------------- | -------- | -------------------- | -------------------- | -------------------------------------------- |
| `license_plate` | `string` | License plate number | `licensePlateNumber` | Direct mapping                               |
| `timestamp`     | `Date`   | Alert time           | `pushTime`           | Direct mapping                               |
| -               | -        | -                    | `carType`            | Not mapped (field doesn't exist in database) |

### DTO Structure

```typescript
CicAiCameraAlertLicensePlateDto {
  licensePlateNumber: string;  // from license_plate
  pushTime: Date;              // from timestamp
  carType: number;             // not mapped (not in database)
}
```

---

## 5. AiCameraMeasurement (MOCKUP) → CicAiCameraMeasurementDto

### Entity: `AiCameraMeasurement`

| Entity Field                | Type     | Description          | DTO Field                   | Notes                        |
| --------------------------- | -------- | -------------------- | --------------------------- | ---------------------------- |
| `siteId`                    | `string` | Site identifier      | `siteId`                    | Direct mapping               |
| `cicSiteId`                 | `number` | CIC Site ID          | `cicSiteId`                 | Direct mapping               |
| `deviceSn`                  | `string` | Device serial number | `deviceSn`                  | Direct mapping               |
| `pushTime`                  | `string` | Push time            | `pushTime`                  | Direct mapping               |
| `measurement_type`          | `string` | Measurement type     | `measurement.type`          | Nested in measurement object |
| `measurement_dataType`      | `string` | Data type            | `measurement.dataType`      | Nested in measurement object |
| `measurement_value`         | `string` | Measurement value    | `measurement.value`         | Nested in measurement object |
| `measurement_unit`          | `string` | Unit                 | `measurement.unit`          | Nested in measurement object |
| `metadata_coordinateSystem` | `string` | Coordinate system    | `metadata.coordinateSystem` | Nested in metadata object    |

### DTO Structure

```typescript
CicAiCameraMeasurementDto {
  siteId: string;              // from siteId
  cicSiteId: number;           // from cicSiteId
  deviceSn: string;            // from deviceSn
  pushTime: string;            // from pushTime
  measurement: {
    type: string;              // from measurement_type
    dataType: string;          // from measurement_dataType
    value: string;             // from measurement_value
    unit: string;              // from measurement_unit
  };
  metadata: {
    coordinateSystem: string;  // from metadata_coordinateSystem
  }
}
```

---

## 6. Handling Status (MOCKUP) → CicAiCameraAlertHandlingStatusDto

### Entity: Handling Status

| Entity Field   | Type     | Description  | DTO Field     | Notes                                                |
| -------------- | -------- | ------------ | ------------- | ---------------------------------------------------- |
| `alert_id`     | `string` | Alert ID     | `alertId`     | Direct mapping                                       |
| `push_time`    | `string` | Push time    | `pushTime`    | Converted to Date                                    |
| `alert_status` | `number` | Alert status | `alertStatus` | Direct mapping                                       |
| `handle_time`  | `string` | Handle time  | `handleTime`  | Converted to Date, required when `alertStatus === 2` |

### DTO Structure

```typescript
CicAiCameraAlertHandlingStatusDto {
  alertId: string;             // from alert_id
  pushTime: Date;             // from push_time (converted)
  alertStatus: number;        // from alert_status
  handleTime: Date;            // from handle_time (converted, required when alertStatus === 2)
}
```

---

## Common Transformations

### 1. Site ID Conversion

- **From**: `company_code` (string) in Monitor entity
- **To**:
  - `siteId` (string): Direct mapping
  - `cicSiteId` (number): Converted using `stringToNumberBidirectional()`

### 2. Alert Type Conversion

- **From**: `engine` (string) in Detection entity
- **To**:
  - `alertType` (number): Converted using `getAlertMessageIdFromEngine()`
  - `alertMessage` (Record<string, string>): Converted using `getAlertMessageFromEngine()`

### 3. Date Conversions

- Most date fields are converted from `Date` to `Date` or `string` depending on DTO requirements
- `pushTime` in alerts uses `created_at` from Detection entity
- `alertTime` uses `timestamp` from Detection entity

---

## Notes

1. **Hardcoded Values**:
   - `machineType` in `CicAiCameraDto` is hardcoded to `152`
   - `alertLevel` in `CicAiCameraAlertDto` is hardcoded to `0` (no data yet)

2. **Unmapped Fields**:
   - `carType` in `CicAiCameraAlertLicensePlateDto` - field doesn't exist in database
   - `notifyRecipient` and `triggerPersonnel` in `CicAiCameraAlertMetadataDto` - not mapped yet

3. **Related Entities**:
   - `Detection` entity has a `BelongsTo` relationship with `Monitor` entity via `monitor_id` foreign key
   - When mapping Detection to DTOs, related Monitor data is accessed via `entity.monitor` property

4. **Data Sources**:
   - `Monitor` and `Detection` entities are from PostgreSQL database
   - `AiCameraMeasurement` and Handling Status data are from ClickHouse (no dedicated Sequelize entities)

---

## Last Updated

This document was generated based on the codebase as of the current date. Please update this document when entity or DTO structures change.
