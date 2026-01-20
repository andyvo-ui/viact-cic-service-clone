# IoT Device Management API Documentation (Device-001, Device-002, Device-003)

**Document Version:** Based on CIC SSSS API Framework Baseline v0.12.  
**Scope:** Standardized integration for pushing IoT device data from **Solution Vendors** to **Centralised Management Platforms (CMP)**.

---

## 1. General API Standards
To ensure platform stability and security, all device management APIs must adhere to the following:

*   **Security:** OAuth 2.0 with Bearer tokens is mandatory. All endpoints must use **TLS 1.3** transport.
*   **Time & Date:** All timestamps must use **ISO 8601** extended format with time zone information (e.g., `2025-01-06T14:40:16+08:00`).
*   **Rate Limiting:** For Insert/Update/Delete operations, the limit is **5 requests per second** per client.
*   **Payload Limit:** Maximum allowed payload size is **10 MB** per request.
*   **Language:** Multilingual objects must be keyed by BCP 47 tags (e.g., `en-HK`, `zh-HK`, `zh-CN`).

---

## 2. API Specifications

### 2.1 Device-001: Add 4S IoT Device Related Data
Used to register new IoT devices on the CMP. Data is transferred as a **JSON Array** to allow batching.

*   **Endpoint:** `POST https://{domain}/api/v1/devices`
*   **Host:** CMP Vendor
*   **Core Request Body (Example: Smart Monitoring Device):**

| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `category4S` | string | **Yes** | 4S Category code (e.g., `smart-monitoring-device`). |
| `siteId` | string | **Yes** | Vendor-defined unique site ID. |
| `cicSiteId` | integer | No | CIC-standard project ID. |
| `pushAt` | string | **Yes** | Data push time in ISO 8601. |
| `deviceProperties.deviceSn` | string | **Yes** | Unique Serial Number of the device. |
| `worker` | object | **Yes** | Contains `id`, `workerName`, and `phone`. |

**JSON Sample:**
```json
[
  {
    "category4S": "smart-monitoring-device",
    "siteId": "1693279120646",
    "pushAt": "2025-01-06T14:40:16+08:00",
    "deviceProperties": {
      "deviceSn": "SN-8655078237",
      "deviceName": "Watch 001"
    },
    "worker": {
      "workerId": "30054722",
      "workerName": "Tom",
      "phone": "65460363"
    }
  }
]
```

---

### 2.2 Device-002: Update 4S IoT Device Related Data
Used to update details for an existing device. The device is identified by its Serial Number (`deviceSn`) in the URL.

*   **Endpoint:** `PATCH https://{domain}/api/v1/devices/{deviceSn}`
*   **Host:** CMP Vendor
*   **Usage:** Only the fields that need modification should be included in the body, but `category4S` and `siteId` are typically required for identification.

**JSON Sample:**
```json
{
  "category4S": "smart-monitoring-device",
  "siteId": "1693279120646",
  "deviceProperties": {
    "deviceName": "Updated Watch Name"
  },
  "worker": {
    "workerName": "Tom Updated"
  }
}
```

---

### 2.3 Device-003: Delete 4S IoT Device Related Data
Used to remove a device record from the CMP.

*   **Endpoint:** `DELETE https://{domain}/api/v1/devices/{deviceSn}`
*   **Host:** CMP Vendor

---

## 3. Responses and Error Codes
All management APIs return a consistent JSON response structure.

| Code | Message | Description |
| :--- | :--- | :--- |
| `10000` | `success` | The request completed successfully. |
| `10001` | `Invalid param` | Request contains illegal or malformed parameters. |
| `10002` | `Missing parameters` | Required fields (e.g., `siteId`) are missing. |
| **HTTP 401** | `Unauthorized` | Token is missing, invalid, or expired. |
| **HTTP 429** | `Too Many Requests` | Rate limit exceeded (5 requests/second). |

---

## 4. Reference: Category Codes
When calling these APIs, use the standard codes from **Appendix A**:
*   `smart-monitoring-device`
*   `tower-crane`
*   `mobile-plant-operation`
*   `ai-monitoring`
*   `confined-space`
*   `lock-key`
*   `scaffold-coupler`
*   `mewp`
*   `others`