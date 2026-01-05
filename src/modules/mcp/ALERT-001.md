# API Documentation: Alert-001 Add Alert Info (Event Trigger)

**Document Version:** Based on CIC SSSS API Framework Baseline v0.12  
**Target Audience:** Solution Provider (SP) Service  
**Purpose:** Push alert data to the Centralised Management Platform (CMP) immediately upon event detection,.

---

## 1. Overview & Protocol
This API is implemented by the **CMP Vendor** and called by the **Solution Vendor** (Push method).

- **URL:** `https://{domain}/api/v1/alerts`
- **Method:** `POST`
- **TLS Version:** 1.3
- **Content-Type:** `application/json;charset=UTF-8`
- **Rate Limit:** 100 requests per second (Write operations for Alert data).

---

## 2. Authentication
The Solution Vendor must include a valid Bearer Token in the header.

| Header Name | Required | Value Format | Description |
| :--- | :--- | :--- | :--- |
| `authorization` | **Yes** | `Bearer <access_token>` | OAuth 2.0 Access Token. |

---

## 3. Request Body Schema
The payload must be a **JSON Array** to support batching.

### 3.1 Core Parameters
These fields are required for the alert wrapper,.

| Field | Type | Required | Description | Reference |
| :--- | :--- | :--- | :--- | :--- |
| `category4S` | string | **Yes** | Standard device category code (e.g., `smart-monitoring-device`). | See **Ref A** below |
| `siteId` | string | **Yes** | Vendor-defined unique Site ID. | |
| `cicSiteId` | integer | No | CIC-provided Site ID (Recommended). | |
| `deviceSn` | string | **Yes** | Vendor-defined Device Serial Number. | |
| `pushAt` | string | **Yes** | Data push time (ISO 8601 with offset). | |
| `alertProperties` | object | **Yes** | The core alert data object. | |

### 3.2 Alert Properties (`alertProperties`)
Details regarding the specific event,.

| Field | Type | Required | Description | Reference |
| :--- | :--- | :--- | :--- | :--- |
| `alertId` | string | **Yes** | Unique ID for the alert event. | |
| `alertType` | string | **Yes** | Specific alert code (e.g., `fall-detection`). | See **Ref B** below |
| `alertLevel` | integer | **Yes** | `0`: Notification, `1`: Major, `2`: Critical. Default `0`. | |
| `alertStatus` | integer | **Yes** | `0`: Unprocessed, `1`: Processing, `2`: Processed. | |
| `alertMessage` | object | **Yes** | Multilingual message object keys: `en-HK`, `zh-HK`, `zh-CN`. |, |
| `alertTime` | string | **Yes** | Event occurrence time (ISO 8601). | |
| `alertNum` | number | **Yes** | Numerical value associated with the alert (e.g., 40 for temperature). | |

### 3.3 Additional Properties (`additionalProperties`)
Optional fields depending on device context,,.

| Field | Type | Description |
| :--- | :--- | :--- |
| `imageUrl` | string | URL of the snapshot (JPEG). |
| `notifyRecipient` | object | Object containing `name` and `phone`. |
| `triggerPersonnel` | object | Object containing `id` and `name` of the worker involved. |
| `alertDistance` | object | Contains `value` and `unit` (Required for *mobile-plant* proximity alerts). |

---

## 4. Reference Codes

### Ref A: Category 4S Types (`category4S`)
*Source: Appendix A*

| Code | Description |
| :--- | :--- |
| `smart-monitoring-device` | Wearables (Watch, Helmet) |
| `tower-crane` | Tower Crane Monitoring |
| `mobile-plant-operation` | Mobile Machinery |
| `ai-monitoring` | AI Cameras / CV |
| `confined-space` | Confined Space Sensors |
| `lock-key` | Smart Locks |
| `scaffold-coupler` | Scaffold Sensors |
| `mewp` | Mobile Elevating Work Platforms |
| `others` | Other devices |

### Ref B: Common Alert Types (`alertType`)
*Source: Appendix H-. Use these codes in `alertProperties.alertType`.*

**Smart Monitoring Device:**
- `abnormal-body-temperature`
- `abnormal-heartbeat`
- `fall-detection`
- `sos`
- `worker-missing`
- `low-battery`

**AI Monitoring:**
- `not-wearing-safety-helmet`
- `restricted-area` (Intrusion)
- `open-flame`
- `fatigued-driving`
- `smoking-behaviour`

**Tower Crane:**
- `people-in-lifting-range`
- `lifting-height-exceeds-limit`

**Mobile Plant:**
- `too-close-distance`

---

## 5. Implementation Examples

### Scenario: High Body Temperature (Smart Watch)
*Source: Page 84*

```json
[
  {
    "category4S": "smart-monitoring-device",
    "siteId": "SITE-VENDOR-001",
    "cicSiteId": 59495849,
    "deviceSn": "WATCH-SN-888",
    "pushAt": "2025-01-06T14:40:16+08:00",
    "alertProperties": {
      "alertId": "ALERT-302849",
      "alertStatus": 0,
      "alertType": "abnormal-body-temperature",
      "alertLevel": 1,
      "alertMessage": {
        "en-HK": "Abnormal body temperature",
        "zh-HK": "異常體溫",
        "zh-CN": "异常体温"
      },
      "alertTime": "2025-01-06T14:40:10+08:00",
      "alertNum": 39.5
    },
    "additionalProperties": {
      "imageUrl": "https://vendor-cloud.com/img/alert.jpeg",
      "notifyRecipient": {
        "name": "Safety Officer Mike",
        "phone": "85299998888"
      },
      "triggerPersonnel": {
        "id": "W1001",
        "name": "Worker Iris"
      }
    }
  }
]
```

### Scenario: Lifting Zone Intrusion (Tower Crane)
*Source: Page 85*

```json
[
  {
    "category4S": "tower-crane",
    "siteId": "SITE-VENDOR-001",
    "deviceSn": "CRANE-SN-002",
    "pushAt": "2025-01-06T14:40:16+08:00",
    "alertProperties": {
      "alertId": "ALERT-999222",
      "alertStatus": 0,
      "alertType": "people-in-lifting-range",
      "alertLevel": 2,
      "alertMessage": {
        "en-HK": "There are people in the lifting range",
        "zh-HK": "起吊範圍有人",
        "zh-CN": "起吊范围有人"
      },
      "alertTime": "2025-01-06T14:40:16+08:00",
      "alertNum": 1
    },
    "additionalProperties": {
       "imageUrl": "https://vendor-cloud.com/img/crane_risk.jpeg"
    }
  }
]
```

---

## 6. Response & Error Codes
*Source: Appendix J & K,*

| HTTP Code | Custom Code (`data.code`) | Message | Meaning |
| :--- | :--- | :--- | :--- |
| **200** | `10000` | `success` | Data pushed successfully. |
| **400** | `10001` | `Invalid param` | Request format error (e.g., bad JSON). |
| **400** | `10002` | `Missing parameters` | Missing mandatory field (e.g., `siteId`). |
| **429** | - | `Too Many Requests` | Exceeded 100 req/sec limit. |
| **500** | - | `Internal Server Error` | CMP server failure. |