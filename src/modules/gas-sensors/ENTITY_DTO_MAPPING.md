# Entity to DTO Mapping Documentation - Gas Sensors (Confined Space)

This document maps the internal Viact system entities (database models) to the API response DTOs (interfaces returned to clients) for the Gas Sensors (Confined Space Monitoring) module.

## Table of Contents

1. [GasSensor Entity → DeviceResponseDto (Query)](#1-gassensor-entity--deviceresponsedto-query)
2. [GasMeterEvent (ClickHouse) → MeasurementResponseDto (Query)](#2-gasmeterevent-clickhouse--measurementresponsedto-query)
3. [GasMeterAlertEvent (ClickHouse) → AlertResponseDto (Query)](#3-gasmeteralertevent-clickhouse--alertresponsedto-query)
4. [GasDevice (MySQL) → PushDeviceRequestDto (Push)](#4-gasdevice-mysql--pushdevicerequestdto-push)
5. [GasMeterEvent (ClickHouse) → PushMeasurementRequestDto (Push)](#5-gasmeterevent-clickhouse--pushmeasurementrequestdto-push)
6. [GasMeterAlertEvent (ClickHouse) → PushAlertRequestDto (Push)](#6-gasmeteralertevent-clickhouse--pushalertrequestdto-push)
7. [Enums and Constants](#7-enums-and-constants)
8. [Data Sources](#8-data-sources)

---

## 1. GasSensor Entity → DeviceResponseDto (Query)

### Entity: `GasSensor` (Table: `gas_meter_devices`)

| Entity Field     | Type     | Description             | DTO Field              | Notes                                                     |
| ---------------- | -------- | ----------------------- | ---------------------- | --------------------------------------------------------- |
| `device_id`      | `string` | Device SN (Primary key) | `deviceSn`             | Direct mapping                                            |
| `company_code`   | `string` | Site identifier         | `siteId`               | Direct mapping                                            |
| `company_code`   | `string` | Site identifier         | `cicSiteId`            | Always `null` (no mapping data available yet)             |
| `name`           | `string` | Device name             | `deviceName`           | Direct mapping                                            |
| `alias`          | `string` | Device alias/space name | `spaceName`            | Direct mapping (fallback to `name` if null)               |
| `updated_at`     | `Date`   | Last update time        | `pushTime`             | Direct mapping (ISO 8601 format)                          |
| `object_mapping` | -        | Related mapping data    | `locationType`         | `parent_type === 'floor'` → `2`, else `null`              |
| `object_mapping` | -        | Related mapping data    | `metadata`             | Populated when `parent_type === 'floor'`                  |
| `longitude`      | `number` | X-coordinate (floor)    | `metadata.planX`       | From `object_mapping.longitude` (when `locationType = 2`) |
| `latitude`       | `number` | Y-coordinate (floor)    | `metadata.planY`       | From `object_mapping.latitude` (when `locationType = 2`)  |
| -                | -        | -                       | `metadata.locationUrl` | Always `null` (not available)                             |

### DTO Structure

```typescript
DeviceResponseDto {
  siteId: string;              // from company_code
  cicSiteId: number | null;    // always null (no mapping data)
  deviceSn: string;            // from device_id
  deviceName: string;          // from name
  spaceName: string;           // from alias (fallback to name)
  pushTime: string;            // from updated_at (ISO 8601)
  locationType: number | null; // 2 if parent_type='floor', else null
  metadata: {
    locationUrl: string | null;  // always null
    planX: string | null;        // from object_mapping.longitude (when locationType=2)
    planY: string | null;        // from object_mapping.latitude (when locationType=2)
  } | null
}
```

### Location Type Logic

- If `object_mapping.parent_type === 'floor'`:
  - `locationType` = `2` (Floor Plan positioning)
  - `metadata.planX` = `object_mapping.longitude` (as string)
  - `metadata.planY` = `object_mapping.latitude` (as string)
  - `metadata.locationUrl` = `null`
- Else:
  - `locationType` = `null`
  - `metadata` = `null`

---

## 2. GasMeterEvent (ClickHouse) → MeasurementResponseDto (Query)

### Interface: `GasMeterEvent` (Table: `iot_raw_data.gas_meter_events`)

| Field                 | Type     | Description          | DTO Field             | Notes                                                    |
| --------------------- | -------- | -------------------- | --------------------- | -------------------------------------------------------- |
| `company_code`        | `string` | Site identifier      | `siteId`              | Direct mapping                                           |
| `company_code`        | `string` | Site identifier      | `cicSiteId`           | Always `null` (no mapping data available yet)            |
| `sn`                  | `string` | Device SN            | `deviceSn`            | Direct mapping                                           |
| `date_last_seen_utc`  | `Date`   | Event time           | `pushTime`            | Direct mapping (ISO 8601 format)                         |
| `h2s_reading`         | `number` | H2S concentration    | `measurement` (array) | Type: `h2s`, Unit: `ppm`, DataType: `Number`             |
| `co_reading`          | `number` | CO concentration     | `measurement` (array) | Type: `co`, Unit: `ppm`, DataType: `Number`              |
| `o2_reading`          | `number` | O2 concentration     | `measurement` (array) | Type: `o2`, Unit: `%`, DataType: `Number`                |
| `lel_reading`         | `number` | LEL percentage       | `measurement` (array) | Type: `lel`, Unit: `%LEL`, DataType: `Number`            |
| `ch4_reading`         | `number` | CH4 concentration    | `measurement` (array) | Type: `ch4`, Unit: `%LEL`, DataType: `Number`            |
| `co2_reading`         | `number` | CO2 concentration    | `measurement` (array) | Type: `co2`, Unit: `ppm`, DataType: `Number`             |
| `pm25_reading`        | `number` | PM2.5 concentration  | `measurement` (array) | Type: `pm25`, Unit: `µg/m³`, DataType: `Number`          |
| `temperature_reading` | `number` | Temperature          | `measurement` (array) | Type: `temperature`, Unit: `°C`, DataType: `Number`      |
| `humidity_reading`    | `number` | Humidity             | `measurement` (array) | Type: `Humidity`, Unit: `%`, DataType: `Number`          |
| `offline_reading`     | `number` | Device online status | `measurement` (array) | Type: `onlineStatus`, Unit: `status`, DataType: `String` |

### Measurement Type Mapping

| ClickHouse Field      | Measurement Type | Unit     | DataType | Notes                        |
| --------------------- | ---------------- | -------- | -------- | ---------------------------- |
| `h2s_reading`         | `h2s`            | `ppm`    | `Number` | Hydrogen Sulfide             |
| `co_reading`          | `co`             | `ppm`    | `Number` | Carbon Monoxide              |
| `o2_reading`          | `o2`             | `%`      | `Number` | Oxygen                       |
| `lel_reading`         | `lel`            | `%LEL`   | `Number` | Lower Explosive Limit        |
| `ch4_reading`         | `ch4`            | `%LEL`   | `Number` | Methane                      |
| `co2_reading`         | `co2`            | `ppm`    | `Number` | Carbon Dioxide               |
| `pm25_reading`        | `pm25`           | `µg/m³`  | `Number` | Particulate Matter 2.5       |
| `temperature_reading` | `temperature`    | `°C`     | `Number` | Temperature                  |
| `humidity_reading`    | `Humidity`       | `%`      | `Number` | Humidity                     |
| `offline_reading`     | `onlineStatus`   | `status` | `String` | Device connectivity (yes/no) |

### DTO Structure

```typescript
MeasurementResponseDto {
  siteId: string;              // from company_code
  cicSiteId: number | null;    // always null
  deviceSn: string;            // from sn
  pushTime: string;            // from date_last_seen_utc (ISO 8601)
  measurement: MeasurementDto[]; // Array of measurements
}

MeasurementDto {
  type: string;                // e.g., "h2s", "co", "o2"
  dataType: string;            // "Number" or "String"
  value: string;               // Reading value as string
  unit: string;                // e.g., "ppm", "%", "°C"
}
```

**Note**: Each event generates multiple measurement items (one per reading field with non-null value).

---

## 3. GasMeterAlertEvent (ClickHouse) → AlertResponseDto (Query)

### Interface: `GasMeterAlertEventWithDevice` (Tables: `iot_raw_data.gas_meter_alert_events` + `gas_meter_events`)

| Field                 | Type     | Description            | DTO Field      | Notes                                            |
| --------------------- | -------- | ---------------------- | -------------- | ------------------------------------------------ |
| `company_code`        | `string` | Site identifier        | `siteId`       | Direct mapping (from alert or event)             |
| `company_code`        | `string` | Site identifier        | `cicSiteId`    | Always `null` (no mapping data available yet)    |
| `sn`                  | `string` | Device SN              | `deviceSn`     | From joined event                                |
| `name`                | `string` | Device name            | `deviceName`   | From `gas_meter_devices` (nullable)              |
| `date_last_seen_utc`  | `Date`   | Event time             | `pushTime`     | From joined event (ISO 8601 format)              |
| `id`                  | `string` | Alert ID (Primary key) | `alertId`      | Direct mapping from alert                        |
| `level`               | `string` | Alert severity level   | `alertLevel`   | Mapped: "1"→1 (Major), "≥2"→2 (Critical), else→0 |
| `messages`            | `string` | Alert type array       | `alertType`    | Parsed: "['h2s']"→10, "['co']"→3, etc.           |
| `alertType`           | -        | Derived from messages  | `alertMessage` | Multi-language messages (en-HK, zh-HK, zh-CN)    |
| `created_at`          | `Date`   | Alert creation time    | `alertTime`    | Direct mapping (ISO 8601 format)                 |
| `*_reading`           | `number` | Gas reading value      | `alertNum`     | Based on alert type (e.g., h2s → h2s_reading)    |
| `break_rule_operator` | `string` | Threshold operator     | `thresholdMax` | "greaterThan" → use break_rule_value as max      |
| `break_rule_operator` | `string` | Threshold operator     | `thresholdMin` | "lessThan" → use break_rule_value as min         |
| `break_rule_value`    | `number` | Threshold value        | threshold      | Used in thresholdMax or thresholdMin             |
| -                     | -        | -                      | `metadata`     | Always `null` (not available)                    |

### Alert Type Mapping

| Alert Type Code | Alert Type Name   | Value in `alertType` | Message Example (en-HK) |
| --------------- | ----------------- | -------------------- | ----------------------- |
| `h2s`           | H2S Alert         | `10`                 | "H2S Alert"             |
| `co`            | CO Alert          | `3`                  | "CO Alert"              |
| `co2`           | CO2 Alert         | `4`                  | "CO2 Alert"             |
| `o2`            | O2 Alert          | `5`                  | "O2 Alert"              |
| `ch4` / `lel`   | CH4/LEL Alert     | `11`                 | "CH4/LEL Alert"         |
| `pm25` / `pm2`  | PM2.5 Alert       | `8`                  | "PM2.5 Alert"           |
| `temperature`   | Temperature Alert | `2`                  | "Temperature Alert"     |
| `humidity`      | Humidity Alert    | `1`                  | "Humidity Alert"        |
| `hcho` / `ch2o` | HCHO Alert        | `6`                  | "HCHO Alert"            |
| others          | Other Alert       | `9999`               | "Other Alert"           |

### Alert Level Mapping

| Source Level    | Meaning            | CIC `alertLevel` | CIC Meaning  |
| --------------- | ------------------ | ---------------- | ------------ |
| `"1"`           | Standard alert     | `1`              | Major        |
| `"≥2"`          | Urgent (emergency) | `2`              | Critical     |
| `"0"` or `null` | Low priority       | `0`              | Notification |

**Business Rules**:

- Level 1: Standard alert - Regular safety monitoring
- Level ≥2: Urgent - Emergency procedures, immediate evacuation required
- Level 0: Notification - Information only

### Threshold Mapping

| Operator      | thresholdMax       | thresholdMin       | Example                      |
| ------------- | ------------------ | ------------------ | ---------------------------- |
| `greaterThan` | `break_rule_value` | `0`                | H2S > 22 ppm → max=22, min=0 |
| `lessThan`    | `MAX_SAFE_INTEGER` | `break_rule_value` | O2 < 19.5% → max=∞, min=19.5 |
| other         | `break_rule_value` | `0`                | Default                      |

### DTO Structure

```typescript
AlertResponseDto {
  siteId: string;              // from company_code
  cicSiteId: number | null;    // always null
  deviceSn: string;            // from sn (event)
  deviceName: string | null;   // from device (nullable)
  pushTime: string;            // from date_last_seen_utc (ISO 8601)
  alertId: string;             // from id
  alertLevel: number;          // 0=Notification, 1=Major, 2=Critical
  alertType: number;           // 1-11, 9999
  alertMessage: {
    'en-HK': string;           // English message
    'zh-HK': string;           // Traditional Chinese
    'zh-CN': string;           // Simplified Chinese
  };
  alertTime: string;           // from created_at (ISO 8601)
  alertNum: number | null;     // Reading value that triggered alert
  thresholdMax: number | null; // Upper limit
  thresholdMin: number | null; // Lower limit
  metadata: null;              // always null
}
```

---

## 4. GasDevice (MySQL) → PushDeviceRequestDto (Push)

### Interface: `GasDeviceWithMapping` (Source: RabbitMQ → MySQL `gas_meter_devices`)

| Field          | Type     | Description             | DTO Field              | Notes                                             |
| -------------- | -------- | ----------------------- | ---------------------- | ------------------------------------------------- |
| `device_id`    | `string` | Device SN               | `deviceSn`             | Direct mapping                                    |
| `company_code` | `string` | Site identifier         | `siteId`               | Direct mapping                                    |
| `company_code` | `string` | Site identifier         | `cicSiteId`            | Always `undefined` (not available in source data) |
| `name`         | `string` | Device name             | `deviceName`           | Direct mapping (fallback to device_id)            |
| `alias`        | `string` | Device alias/space name | `spaceName`            | Direct mapping (fallback to name or "Unknown")    |
| `updated_at`   | `Date`   | Last update time        | `pushTime`             | Converted to ISO 8601 format                      |
| `parent_type`  | `string` | Object mapping type     | `locationType`         | "floor" → `2`, else → `1`                         |
| `longitude`    | `number` | X-coordinate (floor)    | `metadata.planX`       | When `locationType = 2` (as string)               |
| `latitude`     | `number` | Y-coordinate (floor)    | `metadata.planY`       | When `locationType = 2` (as string)               |
| -              | -        | -                       | `metadata.locationUrl` | Always `undefined` (not available)                |

### DTO Structure

```typescript
PushDeviceRequestDto {
  siteId: string;              // from company_code
  cicSiteId?: number;          // always undefined
  deviceSn: string;            // from device_id
  deviceName: string;          // from name (fallback to device_id)
  spaceName: string;           // from alias (fallback to name or "Unknown")
  pushTime: string;            // from updated_at (ISO 8601)
  locationType: number;        // 1=GPS, 2=Floor plan
  metadata?: {
    locationUrl?: string;      // always undefined
    planX?: string;            // from longitude (when locationType=2)
    planY?: string;            // from latitude (when locationType=2)
  }
}
```

### Queue Information

- **Queue**: `{PREFIX}.cic.gas_sensor.device.push`
- **CMP API**: `POST /api/v1.0.0/measurementTypes/Confined_Space/devices`

---

## 5. GasMeterEvent (ClickHouse) → PushMeasurementRequestDto (Push)

### Interface: `GasMeterEvent` (Source: RabbitMQ → ClickHouse `iot_raw_data.gas_meter_events`)

| Field                 | Type     | Description          | DTO Field             | Notes                                |
| --------------------- | -------- | -------------------- | --------------------- | ------------------------------------ |
| `sn`                  | `string` | Device SN            | `deviceSn`            | Direct mapping                       |
| `company_code`        | `string` | Site identifier      | `siteId`              | Direct mapping                       |
| `company_code`        | `string` | Site identifier      | `cicSiteId`           | Always `undefined` (not available)   |
| `date_last_seen_utc`  | `Date`   | Event time           | `pushTime`            | Converted to ISO 8601 format         |
| `h2s_reading`         | `number` | H2S concentration    | `measurement` (items) | Creates separate measurement item    |
| `co_reading`          | `number` | CO concentration     | `measurement` (items) | Creates separate measurement item    |
| `o2_reading`          | `number` | O2 concentration     | `measurement` (items) | Creates separate measurement item    |
| `lel_reading`         | `number` | LEL percentage       | `measurement` (items) | Creates separate measurement item    |
| `ch4_reading`         | `number` | CH4 concentration    | `measurement` (items) | Creates separate measurement item    |
| `co2_reading`         | `number` | CO2 concentration    | `measurement` (items) | Creates separate measurement item    |
| `pm25_reading`        | `number` | PM2.5 concentration  | `measurement` (items) | Creates separate measurement item    |
| `temperature_reading` | `number` | Temperature          | `measurement` (items) | Creates separate measurement item    |
| `humidity_reading`    | `number` | Humidity             | `measurement` (items) | Creates separate measurement item    |
| `offline_reading`     | `number` | Device online status | `measurement` (items) | 0→"yes", else→"no"                   |
| `longitude`           | `number` | GPS longitude        | `measurement` (items) | Combined with latitude as "lon,lat"  |
| `latitude`            | `number` | GPS latitude         | `measurement` (items) | Combined with longitude as "lon,lat" |

### DTO Structure

```typescript
PushMeasurementRequestDto {
  siteId: string;              // from company_code
  cicSiteId?: number;          // always undefined
  deviceSn: string;            // from sn
  pushTime: string;            // from date_last_seen_utc (ISO 8601)
  measurement: {
    type: string;              // e.g., "h2s", "co", "o2"
    dataType: string;          // "Number" or "String"
    value: string;             // Reading value as string
    unit: string;              // e.g., "ppm", "%", "°C"
  }
}
```

**Important**:

- Each event creates **multiple** `PushMeasurementRequestDto` items (one per reading type)
- Null/undefined readings are skipped
- Special handling for `onlineStatus` (0→"yes", else→"no") and `location` (combined lon,lat)

### Queue Information

- **Queue**: `{PREFIX}.cic.gas_sensor.measurement.push`
- **CMP API**: `POST /api/v1.0.0/measurementTypes/Confined_Space/measurements`

---

## 6. GasMeterAlertEvent (ClickHouse) → PushAlertRequestDto (Push)

### Interface: `GasMeterAlertEventWithDevice` (Source: RabbitMQ → ClickHouse)

Joins `gas_meter_alert_events` with `gas_meter_events` on `event_id` to get device info and reading values.

| Field                 | Type     | Description          | DTO Field                  | Notes                                    |
| --------------------- | -------- | -------------------- | -------------------------- | ---------------------------------------- |
| `sn`                  | `string` | Device SN            | `deviceSn`                 | From joined event                        |
| `sn`                  | `string` | Device SN            | `deviceName`               | Use SN as name (device table not joined) |
| `company_code`        | `string` | Site identifier      | `siteId`                   | Direct mapping                           |
| `company_code`        | `string` | Site identifier      | `cicSiteId`                | Always `undefined` (not available)       |
| `date_last_seen_utc`  | `Date`   | Event time           | `pushTime`                 | From joined event (ISO 8601)             |
| `id`                  | `string` | Alert ID             | `alertId`                  | Direct mapping                           |
| `level`               | `string` | Alert severity level | `alertLevel`               | Mapped: "1"→1, "≥2"→2, else→0            |
| `messages`            | `string` | Alert type array     | `alertType`                | Parsed: "['h2s']"→10, "['co']"→3, etc.   |
| `alertType`           | -        | Derived              | `alertMessage`             | Multi-language messages                  |
| `created_at`          | `Date`   | Alert creation time  | `alertTime`                | Direct mapping (ISO 8601)                |
| `*_reading`           | `number` | Gas reading value    | `alertNum`                 | Based on alert type                      |
| `break_rule_operator` | `string` | Threshold operator   | `thresholdMax`             | "greaterThan" → use break_rule_value     |
| `break_rule_operator` | `string` | Threshold operator   | `thresholdMin`             | "lessThan" → use break_rule_value        |
| `break_rule_value`    | `number` | Threshold value      | threshold                  | Used in max or min                       |
| -                     | -        | -                    | `metadata.notifyRecipient` | Always `undefined` (not available)       |

### DTO Structure

```typescript
PushAlertRequestDto {
  siteId: string;              // from company_code
  cicSiteId?: number;          // always undefined
  deviceSn: string;            // from sn (event)
  deviceName: string;          // from sn (use SN as name)
  pushTime: string;            // from date_last_seen_utc (ISO 8601)
  alertId: string;             // from id
  alertLevel: number;          // 0=Notification, 1=Major, 2=Critical
  alertType: number;           // 1-11, 9999
  alertMessage: {
    'en-HK': string;           // English message
    'zh-HK': string;           // Traditional Chinese
    'zh-CN': string;           // Simplified Chinese
  };
  alertTime: string;           // from created_at (ISO 8601)
  alertNum: number;            // Reading value that triggered alert
  thresholdMax: number;        // Upper limit
  thresholdMin: number;        // Lower limit
  metadata?: {
    notifyRecipient?: {        // always undefined
      StaffID?: string;
      name?: string;
      phone?: string;
    }
  }
}
```

### Queue Information

- **Queue**: `{PREFIX}.cic.gas_sensor.alert.push`
- **CMP API**: `POST /api/v1.0.0/measurementTypes/Confined_Space/alerts`
- **Note**: Service automatically joins with `gas_meter_events` using `event_id` to get device info and readings

---

## 7. Enums and Constants

### 7.1. Location Type Enum (`LocationType`)

| Enum Value               | API Value | Description            |
| ------------------------ | --------- | ---------------------- |
| `GPS_POSITIONING`        | `1`       | GPS positioning        |
| `FLOOR_PLAN_POSITIONING` | `2`       | Floor Plan positioning |

**Mapping Logic**:

- Query: If `object_mapping.parent_type === 'floor'` → `2`, else `null`
- Push: If `parent_type === 'floor'` → `2`, else `1`

### 7.2. Measurement Type Enum (`MeasurementType`)

| Enum Value      | API Value      | Unit     | Description                |
| --------------- | -------------- | -------- | -------------------------- |
| `H2S`           | `h2s`          | `ppm`    | Hydrogen Sulfide           |
| `CO`            | `co`           | `ppm`    | Carbon Monoxide            |
| `O2`            | `o2`           | `%`      | Oxygen                     |
| `LEL`           | `lel`          | `%LEL`   | Lower Explosive Limit      |
| `CH4`           | `ch4`          | `%LEL`   | Methane                    |
| `CO2`           | `co2`          | `ppm`    | Carbon Dioxide             |
| `PM25`          | `pm25`         | `µg/m³`  | Particulate Matter 2.5     |
| `TEMPERATURE`   | `temperature`  | `°C`     | Temperature                |
| `HUMIDITY`      | `Humidity`     | `%`      | Humidity                   |
| `ONLINE_STATUS` | `onlineStatus` | `status` | Device connectivity status |

### 7.3. Measurement Data Type Enum

| Enum Value | Usage                                   |
| ---------- | --------------------------------------- |
| `Number`   | All sensor readings (H2S, CO, O2, etc.) |
| `String`   | onlineStatus ("yes"/"no"), location     |

### 7.4. Alert Type Enum (`AlertType` / `PushAlertType`)

| Enum Value          | API Value | Description       | Message Sources |
| ------------------- | --------- | ----------------- | --------------- |
| `HUMIDITY_ALERT`    | `1`       | Humidity Alert    | "humidity"      |
| `TEMPERATURE_ALERT` | `2`       | Temperature Alert | "temperature"   |
| `CO_ALERT`          | `3`       | CO Alert          | "co"            |
| `CO2_ALERT`         | `4`       | CO2 Alert         | "co2"           |
| `O2_ALERT`          | `5`       | O2 Alert          | "o2"            |
| `HCHO_ALERT`        | `6`       | HCHO Alert        | "hcho", "ch2o"  |
| `TVOC_ALERT`        | `7`       | TVOC Alert        | "tvoc"          |
| `PM2_ALERT`         | `8`       | PM2.5 Alert       | "pm25", "pm2"   |
| `PM10_ALERT`        | `9`       | PM10 Alert        | "pm10"          |
| `H2S_ALERT`         | `10`      | H2S Alert         | "h2s"           |
| `CH4_ALERT`         | `11`      | CH4/LEL Alert     | "ch4", "lel"    |
| `OTHERS`            | `9999`    | Other Alert       | any other value |

**Parsing Logic**: Parse `messages` field (e.g., "['h2s']") to extract alert type string, then map to enum value.

### 7.5. Alert Level Enum (`AlertLevel` / `PushAlertLevel`)

| Enum Value     | API Value | Description  | Source Mapping                |
| -------------- | --------- | ------------ | ----------------------------- |
| `NOTIFICATION` | `0`       | Notification | Level "0" or invalid          |
| `MAJOR`        | `1`       | Major        | Level "1" (Standard alert)    |
| `CRITICAL`     | `2`       | Critical     | Level "≥2" (Urgent/Emergency) |

**Business Logic**:

```typescript
// Source level → CIC level mapping
if (level >= 2) return CRITICAL; // Emergency procedures, evacuate
if (level === 1) return MAJOR; // Standard alert
return NOTIFICATION; // Low priority or invalid
```

### 7.6. Alert Message Mapping

Each alert type has multi-language messages:

| Alert Type | en-HK             | zh-HK (Traditional) | zh-CN (Simplified) |
| ---------- | ----------------- | ------------------- | ------------------ |
| 1          | Humidity Alert    | 濕度警報            | 湿度警报           |
| 2          | Temperature Alert | 溫度警報            | 温度警报           |
| 3          | CO Alert          | 一氧化碳警報        | 一氧化碳警报       |
| 4          | CO2 Alert         | 二氧化碳警報        | 二氧化碳警报       |
| 5          | O2 Alert          | 氧氣警報            | 氧气警报           |
| 6          | HCHO Alert        | 甲醛警報            | 甲醛警报           |
| 7          | TVOC Alert        | 揮發性有機物警報    | 挥发性有机物警报   |
| 8          | PM2.5 Alert       | PM2.5警報           | PM2.5警报          |
| 9          | PM10 Alert        | PM10警報            | PM10警报           |
| 10         | H2S Alert         | 硫化氫警報          | 硫化氢警报         |
| 11         | CH4/LEL Alert     | 甲烷/可燃氣體警報   | 甲烷/可燃气体警报  |
| 9999       | Other Alert       | 其他警報            | 其他警报           |

---

## 8. Data Sources

### 8.1. MySQL Database

**Table**: `gas_meter_devices`

- Stores device information (SN, name, alias, company_code)
- Linked to `objects_mapping` via `device_id` (foreign key to `object_id`)

**Table**: `objects_mapping`

- Stores location mapping information
- Fields: `object_id`, `object_type`, `parent_id`, `parent_type`, `longitude`, `latitude`
- Used for determining `locationType` and floor plan coordinates

### 8.2. ClickHouse Database

**Database**: `iot_raw_data` (configured via `CLICKHOUSE_DATABASE` env var)

**Table**: `gas_meter_events`

- Stores sensor measurement data
- Fields: All gas sensor readings (h2s, co, o2, lel, ch4, co2, pm25, temperature, humidity, etc.)
- Primary key: `id`

**Table**: `gas_meter_alert_events`

- Stores alert events
- Fields: `id`, `event_id` (FK to gas_meter_events), `messages`, `level`, `break_rule_operator`, `break_rule_value`, `created_at`, etc.
- Joins with `gas_meter_events` on `event_id` to get device info and readings

### 8.3. RabbitMQ Queues

**Device Push Queue**: `{PREFIX}.cic.gas_sensor.device.push`

- Receives: `GasDeviceWithMapping` (from MySQL)
- Sends to: CMP API `/api/v1.0.0/measurementTypes/Confined_Space/devices`

**Measurement Push Queue**: `{PREFIX}.cic.gas_sensor.measurement.push`

- Receives: `GasMeterEvent` (from ClickHouse)
- Sends to: CMP API `/api/v1.0.0/measurementTypes/Confined_Space/measurements`

**Alert Push Queue**: `{PREFIX}.cic.gas_sensor.alert.push`

- Receives: `GasMeterAlertEvent` (from ClickHouse)
- Sends to: CMP API `/api/v1.0.0/measurementTypes/Confined_Space/alerts`

---

## Common Transformations

### 1. Site ID Conversion

- **From**: `company_code` (string) in all entities
- **To**:
  - `siteId` (string): Direct mapping
  - `cicSiteId` (number): Query endpoints return `null`, Push endpoints use `undefined` (not available)

### 2. Date/Time Conversions

- All date fields are converted to ISO 8601 string format
- Uses `formatTimestampWithTimezone()` utility function
- Format: `YYYY-MM-DDTHH:mm:ss+HH:mm` (e.g., `2025-11-20T11:00:05+08:00`)

### 3. Message Parsing (Alerts)

- **From**: `messages` (string) like `"['h2s']"` or `"['pm25']"`
- **To**: `alertType` (number)
- **Process**:
  1. Replace single quotes with double quotes: `"['h2s']"` → `"["h2s"]"`
  2. Parse as JSON array: `["h2s"]`
  3. Extract first element: `"h2s"`
  4. Map to alert type enum: `"h2s"` → `10` (H2S_ALERT)

### 4. Threshold Calculation

Based on `break_rule_operator` and `break_rule_value`:

```typescript
if (operator === 'greaterThan') {
  thresholdMax = break_rule_value;
  thresholdMin = 0;
} else if (operator === 'lessThan') {
  thresholdMax = Number.MAX_SAFE_INTEGER;
  thresholdMin = break_rule_value;
} else {
  thresholdMax = break_rule_value;
  thresholdMin = 0;
}
```

### 5. Alert Number Extraction

- Based on `alertType`, find corresponding reading field
- Example: `alertType = 10` (H2S) → read `h2s_reading` from joined event
- Mapping stored in `ALERT_TYPE_TO_READING_FIELD` constant

### 6. Multiple Measurements from Single Event (Push)

Each `GasMeterEvent` generates multiple `PushMeasurementRequestDto` items:

```typescript
// Example: One event with 3 readings creates 3 push items
{
  sn: "0813163497",
  h2s_reading: 22.0,    // → Item 1: type="h2s", value="22.0"
  co_reading: 5.0,      // → Item 2: type="co", value="5.0"
  o2_reading: 20.9,     // → Item 3: type="o2", value="20.9"
  // ... other fields with null values are skipped
}
```

---

## Notes

### Hardcoded/Fixed Values

1. **cicSiteId**:
   - Query endpoints: Always `null`
   - Push endpoints: Always `undefined`
   - Reason: No mapping data available yet

2. **metadata.locationUrl** (Devices):
   - Always `null` (query) or `undefined` (push)
   - Reason: Not available in database

3. **metadata.notifyRecipient** (Alerts):
   - Always `null` (query) or `undefined` (push)
   - Reason: Not available in source data

---

## Notes

### Hardcoded/Fixed Values

1. **cicSiteId**:
   - Query endpoints: Always `null`
   - Push endpoints: Always `undefined`
   - Reason: No mapping data available yet

2. **metadata.locationUrl** (Devices):
   - Always `null` (query) or `undefined` (push)
   - Reason: Not available in database

3. **metadata.notifyRecipient** (Alerts):
   - Always `null` (query) or `undefined` (push)
   - Reason: Not available in source data

### Unmapped Fields

- `metadata.locationUrl` in `DeviceResponseDto` - not available in database
- `metadata.notifyRecipient` in `AlertResponseDto` - not available in source data
- Device name in alert push - uses SN instead (device table not joined)

### Data Sources

- **MySQL**: `gas_meter_devices` (device info), `objects_mapping` (location data)
- **ClickHouse**: `gas_meter_events` (measurements), `gas_meter_alert_events` (alerts)
- **RabbitMQ Queues**:
  - Device: `{PREFIX}.cic.gas_sensor.device.push`
  - Measurement: `{PREFIX}.cic.gas_sensor.measurement.push`
  - Alert: `{PREFIX}.cic.gas_sensor.alert.push`

### API Endpoints

- **Query Devices**: `GET /api/v1.0.0/measurementTypes/Confined_Space/devices`
- **Query Measurements**: `GET /api/v1.0.0/measurementTypes/Confined_Space/measurements`
- **Query Alerts**: `GET /api/v1.0.0/measurementTypes/Confined_Space/alerts`
- **Push Devices**: `POST /api/v1.0.0/measurementTypes/Confined_Space/devices`
- **Push Measurements**: `POST /api/v1.0.0/measurementTypes/Confined_Space/measurements`
- **Push Alerts**: `POST /api/v1.0.0/measurementTypes/Confined_Space/alerts`

### Special Cases

1. **Location Type Logic**:
   - Query: `parent_type='floor'` → `locationType=2`, else `null`
   - Push: `parent_type='floor'` → `locationType=2`, else `1` (GPS)

2. **Alert Level 0 Handling**:
   - Source system doesn't use Level 0
   - CIC API has Level 0 (Notification)
   - Used as fallback for invalid/unknown levels

3. **Multiple Alert Types**:
   - If `messages` array has multiple items, only first is used
   - Example: `["h2s", "co"]` → processes only `"h2s"`

4. **Null Reading Filtering**:
   - Push measurements: Null/undefined readings are skipped
   - Query measurements: All readings included in array

5. **Multiple Measurements from Single Event**:
   - Each `GasMeterEvent` creates multiple `PushMeasurementRequestDto` items
   - One item per reading type with non-null value
   - Special handling for `onlineStatus` and `location`

6. **Alert Data Join**:
   - Alert push handler automatically joins `gas_meter_alert_events` with `gas_meter_events` using `event_id`
   - Required to get device SN and sensor readings for alert

7. **ClickHouse Database Configuration**:
   - Database name read from environment variable: `CLICKHOUSE_DATABASE`
   - Default: `iot_raw_data`
   - Used in table references: `${database}.gas_meter_events`

---

## Last Updated

This document reflects the gas-sensors module implementation as of December 2024. Please update when entity or DTO structures change.
