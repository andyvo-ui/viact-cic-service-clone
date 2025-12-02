# Entity to DTO Mapping Documentation

This document maps the internal Viact system entities (database models) to the API response DTOs (interfaces returned to clients) for the Smart Locks module.

## Table of Contents

1. [SmartLockDeviceInfo Entity → DeviceResponseDto](#1-smartlockdeviceinfo-entity--deviceresponsedto)
2. [SmartLockEventLogs Entity → MeasurementResponseDto](#2-smartlockeventlogs-entity--measurementresponsedto)
3. [SmartLockAlarmEvent Entity → AlertResponseDto](#3-smartlockalarmevent-entity--alertresponsedto)
4. [SmartLockEvent (RabbitMQ) → PushMeasurementRequestDto](#4-smartlockevent-rabbitmq--pushmeasurementrequestdto)
5. [SmartLockAlertEvent (RabbitMQ) → PushAlertRequestDto](#5-smartlockalertevent-rabbitmq--pushalertrequestdto)
6. [Enums and Constants](#6-enums-and-constants)

---

## 1. SmartLockDeviceInfo Entity → DeviceResponseDto

### Entity: `SmartLockDeviceInfo` (Table: `smart_lock_device_info`)

| Entity Field   | Type      | Description             | DTO Field               | Notes                                                             |
| -------------- | --------- | ----------------------- | ----------------------- | ----------------------------------------------------------------- |
| `id`           | `string`  | Device SN (Primary key) | `deviceSn`              | Direct mapping                                                    |
| `company_code` | `string`  | Site identifier         | `siteId`                | Direct mapping                                                    |
| `company_code` | `string`  | Site identifier         | `cicSiteId`             | Always `null` (no mapping data available yet)                     |
| `name`         | `string`  | Device name             | `deviceName`            | Direct mapping                                                    |
| `updated_at`   | `Date`    | Last update time        | `pushTime`              | Direct mapping (ISO 8601 format)                                  |
| `type`         | `string`  | Lock type               | `lockType`              | Converted via `mapLockTypeToNumber()` (1-5)                       |
| `lock_status`  | `boolean` | Lock status             | `blnState`              | Converted: `true` → `3` (Idle), `false` → `2` (Disabled)          |
| `longitude`    | `number`  | GPS longitude           | `locationType`          | If both `longitude` and `latitude` exist → `1` (GPS), else `null` |
| `latitude`     | `number`  | GPS latitude            | `locationType`          | If both `longitude` and `latitude` exist → `1` (GPS), else `null` |
| `longitude`    | `number`  | GPS longitude           | `metadata.longitude`    | Included in metadata when `locationType = 1`                      |
| `latitude`     | `number`  | GPS latitude            | `metadata.latitude`     | Included in metadata when `locationType = 1`                      |
| -              | -         | -                       | `metadata.locationUrl`  | Always `null` (not available in database)                         |
| -              | -         | -                       | `metadata.planX`        | Always `null` (not available in database)                         |
| -              | -         | -                       | `metadata.planY`        | Always `null` (not available in database)                         |
| -              | -         | -                       | `metadata.locationDesc` | Always `null` (not available in database)                         |

### DTO Structure

```typescript
DeviceResponseDto {
  siteId: string;              // from company_code
  cicSiteId: number | null;    // always null (no mapping data)
  deviceSn: string;            // from id
  deviceName: string;          // from name
  pushTime: string;            // from updated_at (ISO 8601)
  lockType: number;            // from type (1-5: wifi_lock, bluetooth_lock, 4g_lock, lora_lock, other_lock)
  blnState: number;            // from lock_status (2: Disabled, 3: Idle)
  locationType: number | null; // 1 if longitude & latitude exist, else null
  metadata: {
    locationUrl: string | null;    // always null
    planX: string | null;          // always null
    planY: string | null;          // always null
    locationDesc: string | null;    // always null
    longitude: string | null;       // from longitude (when locationType = 1)
    latitude: string | null;        // from latitude (when locationType = 1)
  }
}
```

---

## 2. SmartLockEventLogs Entity → MeasurementResponseDto

### Entity: `SmartLockEventLogs` (Table: `smart_lock_event_logs`)

| Entity Field   | Type     | Description     | DTO Field               | Notes                                                                                                                             |
| -------------- | -------- | --------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `company_code` | `string` | Site identifier | `siteId`                | Direct mapping                                                                                                                    |
| `company_code` | `string` | Site identifier | `cicSiteId`             | Always `null` (no mapping data available yet)                                                                                     |
| `asset_id`     | `string` | Device SN       | `deviceSn`              | Direct mapping                                                                                                                    |
| `datetime`     | `Date`   | Event time      | `pushTime`              | Direct mapping (ISO 8601 format)                                                                                                  |
| `event_type`   | `string` | Event type      | `measurement.type`      | Always `"event"`                                                                                                                  |
| `event_type`   | `string` | Event type      | `measurement.dataType`  | Always `"String"`                                                                                                                 |
| `event_type`   | `string` | Event type      | `measurement.value`     | Mapped: `unlock/into_the_area_unblocked/unpack_door` → `"open"`, `close_the_lock/out_of_the_area_seal/close_box_door` → `"close"` |
| -              | -        | -               | `measurement.unit`      | Always empty string `""`                                                                                                          |
| -              | -        | -               | `metadata.operatorName` | Always `null` (card field not used for mapping)                                                                                   |

### Event Type Mapping

| Database `event_type`     | Measurement `value` |
| ------------------------- | ------------------- |
| `unlock`                  | `"open"`            |
| `into_the_area_unblocked` | `"open"`            |
| `unpack_door`             | `"open"`            |
| `close_the_lock`          | `"close"`           |
| `out_of_the_area_seal`    | `"close"`           |
| `close_box_door`          | `"close"`           |

### DTO Structure

```typescript
MeasurementResponseDto {
  siteId: string;              // from company_code
  cicSiteId: number | null;    // always null
  deviceSn: string;            // from asset_id
  pushTime: string;            // from datetime (ISO 8601)
  measurement: {
    type: string;              // always "event"
    dataType: string;          // always "String"
    value: string;             // "open" or "close" based on event_type
    unit: string;             // always ""
  };
  metadata: {
    operatorName: string | null; // always null
  }
}
```

---

## 3. SmartLockAlarmEvent Entity → AlertResponseDto

### Entity: `SmartLockAlarmEvent` (Table: `smart_lock_alarm_events`)

| Entity Field   | Type     | Description            | DTO Field                  | Notes                                              |
| -------------- | -------- | ---------------------- | -------------------------- | -------------------------------------------------- |
| `id`           | `string` | Alert ID (Primary key) | `alertId`                  | Direct mapping                                     |
| `company_code` | `string` | Site identifier        | `siteId`                   | Direct mapping                                     |
| `company_code` | `string` | Site identifier        | `cicSiteId`                | Always `null` (no mapping data available yet)      |
| `asset_id`     | `string` | Device SN              | `deviceSn`                 | Direct mapping                                     |
| `datetime`     | `Date`   | Alert time             | `pushTime`                 | Direct mapping (ISO 8601 format)                   |
| `datetime`     | `Date`   | Alert time             | `alertTime`                | Direct mapping (ISO 8601 format)                   |
| `alarm_type`   | `number` | Alarm type (DB)        | `alertType`                | Converted via `mapAlarmTypeToAlertType()` (1-9)    |
| `alarm_type`   | `number` | Alarm type (DB)        | `alertLevel`               | Always `0` (Notification)                          |
| `alarm_type`   | `number` | Alarm type (DB)        | `alertMessage`             | Converted via `getAlertMessage()` (multi-language) |
| -              | -        | -                      | `metadata.notifyRecipient` | Always `null` (not available in database)          |

### Alarm Type Mapping (Database → CIC)

| Database `alarm_type` | DB Meaning           | CIC `alertType` | CIC Meaning                         |
| --------------------- | -------------------- | --------------- | ----------------------------------- |
| `45`                  | LOW_BATTERY          | `1`             | Low battery power                   |
| `42`                  | UNLOCK_FOR_TOO_LONG  | `2`             | Not locked for a long time          |
| `40`                  | ROPE_CUT             | `3`             | The lock rod/lock rope wire damaged |
| `401`                 | LOCK_PICKING_ALARM   | `3`             | The lock rod/lock rope wire damaged |
| `43`                  | WRONG_PASS_MANY_TIME | `4`             | Failed to unlock                    |
| `44`                  | INVALID_CARD         | `4`             | Failed to unlock                    |
| `46`                  | BACK_COVER_OPEN      | `7`             | Open the cover of the main unit     |
| `41`                  | VIBRATION            | `8`             | Motor abnormality                   |
| `400`                 | VIBRATION_ALARM      | `8`             | Motor abnormality                   |
| `47`                  | CARD_LOCK            | `9`             | Others                              |
| Other values          | -                    | `9`             | Others                              |

### Alert Message Mapping

Each `alertType` (1-9) maps to a multi-language message object:

```typescript
AlertMessageDto {
  'en-HK': string;  // English (Hong Kong)
  'zh-HK': string;  // Traditional Chinese (Hong Kong)
  'zh-CN': string;  // Simplified Chinese (China)
}
```

### DTO Structure

```typescript
AlertResponseDto {
  siteId: string;              // from company_code
  cicSiteId: number | null;    // always null
  deviceSn: string;            // from asset_id
  pushTime: string;            // from datetime (ISO 8601)
  alertId: string;             // from id
  alertLevel: number;           // always 0 (Notification)
  alertTime: string;           // from datetime (ISO 8601)
  alertType: number;           // from alarm_type (converted to 1-9)
  alertMessage: {
    'en-HK': string;           // from alarm_type (converted)
    'zh-HK': string;           // from alarm_type (converted)
    'zh-CN': string;           // from alarm_type (converted)
  };
  metadata: {
    notifyRecipient: null;     // always null
  }
}
```

---

## 4. SmartLockEvent (RabbitMQ) → PushMeasurementRequestDto

### Interface: `SmartLockEvent` (Received from RabbitMQ)

| Field          | Type             | Description     | DTO Field               | Notes                                                                               |
| -------------- | ---------------- | --------------- | ----------------------- | ----------------------------------------------------------------------------------- |
| `asset_id`     | `string`         | Device SN       | `deviceSn`              | Direct mapping                                                                      |
| `company_code` | `string`         | Site identifier | `siteId`                | Direct mapping                                                                      |
| `company_code` | `string`         | Site identifier | `cicSiteId`             | Always `undefined` (not available in RabbitMQ data)                                 |
| `datetime`     | `Date \| string` | Event time      | `pushTime`              | Converted to ISO 8601 format                                                        |
| `event_type`   | `string`         | Event type      | `measurement.type`      | Always `"event"`                                                                    |
| `event_type`   | `string`         | Event type      | `measurement.dataType`  | Always `"String"`                                                                   |
| `event_type`   | `string`         | Event type      | `measurement.value`     | Mapped: `unlock/into_the_area_unblocked/unpack_door` → `"open"`, others → `"close"` |
| -              | -                | -               | `measurement.unit`      | Always empty string `""`                                                            |
| -              | -                | -               | `metadata.operatorName` | Always `null` (card field not used)                                                 |

### DTO Structure

```typescript
PushMeasurementRequestDto {
  siteId: string;              // from company_code
  cicSiteId?: number;          // always undefined
  deviceSn: string;            // from asset_id
  pushTime: string;            // from datetime (ISO 8601)
  measurement: {
    type: 'event';             // always "event"
    dataType: 'String';        // always "String"
    value: string;             // "open" or "close"
    unit: string;              // always ""
  };
  metadata?: {
    operatorName: null;        // always null
  }
}
```

---

## 5. SmartLockAlertEvent (RabbitMQ) → PushAlertRequestDto

### Interface: `SmartLockAlertEvent` (Received from RabbitMQ)

| Field          | Type             | Description     | DTO Field                  | Notes                                               |
| -------------- | ---------------- | --------------- | -------------------------- | --------------------------------------------------- |
| `id`           | `string`         | Alert ID        | `alertId`                  | Direct mapping                                      |
| `asset_id`     | `string`         | Device SN       | `deviceSn`                 | Direct mapping                                      |
| `company_code` | `string`         | Site identifier | `siteId`                   | Direct mapping                                      |
| `company_code` | `string`         | Site identifier | `cicSiteId`                | Always `undefined` (not available in RabbitMQ data) |
| `datetime`     | `Date \| string` | Alert time      | `pushTime`                 | Converted to ISO 8601 format                        |
| `datetime`     | `Date \| string` | Alert time      | `alertTime`                | Converted to ISO 8601 format                        |
| `alarm_type`   | `number`         | Alarm type (DB) | `alertType`                | Converted via `mapAlarmTypeToAlertType()` (1-9)     |
| `alarm_type`   | `number`         | Alarm type (DB) | `alertLevel`               | Always `0` (Notification)                           |
| `alarm_type`   | `number`         | Alarm type (DB) | `alertMessage`             | Converted via `getAlertMessage()` (multi-language)  |
| -              | -                | -               | `metadata.notifyRecipient` | Always `null` (not available)                       |

### DTO Structure

```typescript
PushAlertRequestDto {
  siteId: string;              // from company_code
  cicSiteId?: number;          // always undefined
  deviceSn: string;            // from asset_id
  pushTime: string;            // from datetime (ISO 8601)
  alertId: string;            // from id
  alertLevel: number;          // always 0 (Notification)
  alertTime: string;           // from datetime (ISO 8601)
  alertType: number;          // from alarm_type (converted to 1-9)
  alertMessage: {
    'zh-CN': string;          // required
    'zh-HK': string;          // required
    'en-HK'?: string;         // optional
  };
  metadata?: {
    notifyRecipient: null;     // always null
  }
}
```

---

## 6. Enums and Constants

### 6.1. Lock Type Enum (`SmartLockType`)

| Enum Value       | API `lockType` | Description    |
| ---------------- | -------------- | -------------- |
| `wifi_lock`      | `1`            | WiFi Lock      |
| `bluetooth_lock` | `2`            | Bluetooth Lock |
| `4g_lock`        | `3`            | 4G Lock        |
| `lora_lock`      | `4`            | LoRa Lock      |
| `other_lock`     | `5`            | Other Lock     |

**Mapping Function**: `mapLockTypeToNumber(lockType: string): number`

### 6.2. Device Status Enum (`DeviceStatus` / `blnState`)

| Enum Value | API `blnState` | Description         |
| ---------- | -------------- | ------------------- |
| `BINDING`  | `1`            | Binding in progress |
| `DISABLED` | `2`            | Disabled            |
| `IDLE`     | `3`            | Idle                |

**Mapping Logic**:

- `lock_status = true` → `blnState = 3` (Idle)
- `lock_status = false` → `blnState = 2` (Disabled)

### 6.3. Location Type Enum (`LocationType`)

| Enum Value   | API `locationType` | Description            |
| ------------ | ------------------ | ---------------------- |
| `GPS`        | `1`                | GPS positioning        |
| `FLOOR_PLAN` | `2`                | Floor Plan positioning |

**Mapping Logic**:

- If both `longitude` and `latitude` exist → `locationType = 1` (GPS)
- Otherwise → `locationType = null`

### 6.4. Alert Type Enum (`AlertType`)

| Enum Value                   | API `alertType` | Description                         |
| ---------------------------- | --------------- | ----------------------------------- |
| `LOW_BATTERY_POWER`          | `1`             | Low battery power                   |
| `NOT_LOCKED_FOR_LONG_TIME`   | `2`             | Not locked for a long time          |
| `LOCK_ROD_ROPE_WIRE_DAMAGED` | `3`             | The lock rod/lock rope wire damaged |
| `FAILED_TO_UNLOCK`           | `4`             | Failed to unlock                    |
| `SHELL_DAMAGE`               | `5`             | Shell damage                        |
| `LOCK_ROD_DAMAGED`           | `6`             | The lock rod was damaged            |
| `OPEN_COVER_MAIN_UNIT`       | `7`             | Open the cover of the main unit     |
| `MOTOR_ABNORMALITY`          | `8`             | Motor abnormality                   |
| `OTHERS`                     | `9`             | Others                              |

**Mapping Function**: `mapAlarmTypeToAlertType(alarmType: number): number`

### 6.5. Alert Level Enum (`AlertLevel`)

| Enum Value     | API `alertLevel` | Description  |
| -------------- | ---------------- | ------------ |
| `NOTIFICATION` | `0`              | Notification |
| `MAJOR`        | `1`              | Major        |
| `CRITICAL`     | `2`              | Critical     |

**Current Implementation**: Always returns `0` (Notification)

### 6.6. Event Type Enum (`SmartLockEventTypes`)

| Enum Value                | Measurement `value` | Description         |
| ------------------------- | ------------------- | ------------------- |
| `unlock`                  | `"open"`            | Unlock event        |
| `into_the_area_unblocked` | `"open"`            | Into area unblocked |
| `unpack_door`             | `"open"`            | Unpack door         |
| `close_the_lock`          | `"close"`           | Close the lock      |
| `out_of_the_area_seal`    | `"close"`           | Out of area seal    |
| `close_box_door`          | `"close"`           | Close box door      |

### 6.7. Alarm Type Constants (`SmartLockAlarmTypes`)

| Constant Value | Meaning              |
| -------------- | -------------------- |
| `40`           | ROPE_CUT             |
| `41`           | VIBRATION            |
| `42`           | UNLOCK_FOR_TOO_LONG  |
| `43`           | WRONG_PASS_MANY_TIME |
| `44`           | INVALID_CARD         |
| `45`           | LOW_BATTERY          |
| `46`           | BACK_COVER_OPEN      |
| `47`           | CARD_LOCK            |
| `400`          | VIBRATION_ALARM      |
| `401`          | LOCK_PICKING_ALARM   |

---

## Common Transformations

### 1. Site ID Conversion

- **From**: `company_code` (string) in entities
- **To**:
  - `siteId` (string): Direct mapping
  - `cicSiteId` (number): Currently always `null` (no mapping data available yet)

### 2. Alarm Type to Alert Type Conversion

- **From**: `alarm_type` (number) in `SmartLockAlarmEvent` entity
- **To**: `alertType` (number 1-9) via `mapAlarmTypeToAlertType()`
- **Mapping**: See [Alarm Type Mapping](#alarm-type-mapping-database--cic) section above

### 3. Alert Message Conversion

- **From**: `alarm_type` (number) in `SmartLockAlarmEvent` entity
- **To**: `alertMessage` (multi-language object) via `getAlertMessage()`
- **Languages**: `en-HK`, `zh-HK`, `zh-CN`

### 4. Event Type to Measurement Value Conversion

- **From**: `event_type` (string) in `SmartLockEventLogs` entity
- **To**: `measurement.value` (string: `"open"` or `"close"`)
- **Mapping**: See [Event Type Mapping](#event-type-mapping) section above

### 5. Lock Type Conversion

- **From**: `type` (string) in `SmartLockDeviceInfo` entity
- **To**: `lockType` (number 1-5) via `mapLockTypeToNumber()`
- **Mapping**: See [Lock Type Enum](#61-lock-type-enum-smartlocktype) section above

### 6. Date Conversions

- Most date fields are converted from `Date` to ISO 8601 string format
- Uses `formatTimestampWithTimezone()` utility function
- Format: `YYYY-MM-DDTHH:mm:ss+HH:mm` (e.g., `2025-01-06T14:40:16+08:00`)

---

## Notes

1. **Hardcoded Values**:
   - `cicSiteId` is always `null` in all DTOs (no mapping data available yet)
   - `alertLevel` is always `0` (Notification) for all alerts
   - `measurement.unit` is always empty string `""`
   - `metadata.operatorName` is always `null` (card field not used for mapping)
   - `metadata.notifyRecipient` is always `null` (not available in database)

2. **Unmapped Fields**:
   - `metadata.locationUrl`, `metadata.planX`, `metadata.planY`, `metadata.locationDesc` in `DeviceResponseDto` - not available in database
   - `metadata.notifyRecipient` in `AlertResponseDto` - not available in database
   - `metadata.operatorName` in `MeasurementResponseDto` - card field exists but not used for mapping

3. **Data Sources**:
   - `SmartLockDeviceInfo`, `SmartLockEventLogs`, and `SmartLockAlarmEvent` entities are from MySQL database
   - `SmartLockEvent` and `SmartLockAlertEvent` interfaces represent data received from RabbitMQ queues

4. **RabbitMQ Queues**:
   - Measurement queue: `{PREFIX}.cic.smart_lock.measurement.push`
   - Alert queue: `{PREFIX}.cic.smart_lock.alert.push`

5. **CMP API Endpoints**:
   - Push Measurements: `POST /api/v1.0.0/measurementTypes/Lock_and_Key/measurements`
   - Push Alerts: `POST /api/v1.0.0/measurementTypes/Lock_and_Key/alerts`

6. **Location Type Logic**:
   - `locationType` is determined by checking if both `longitude` and `latitude` exist
   - If both exist → `locationType = 1` (GPS), and coordinates are included in `metadata`
   - If either is missing → `locationType = null`, and `metadata` contains all fields with `null` values

7. **Device Status Logic**:
   - `blnState` is determined from `lock_status` boolean field
   - `lock_status = true` → `blnState = 3` (Idle - device is in normal use)
   - `lock_status = false` → `blnState = 2` (Disabled - device is disabled)
   - Note: `blnState = 1` (Binding in progress) is not currently mapped from database

---

## Last Updated

This document was generated based on the codebase as of the current date. Please update this document when entity or DTO structures change.
