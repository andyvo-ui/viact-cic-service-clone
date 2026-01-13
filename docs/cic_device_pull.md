This documentation provides the technical specifications for the **Device-004** and **Device-005** APIs, based on the **CIC SSSS API Framework Baseline v0.12**. These are **Pull APIs**, meaning they are implemented by the **Solution Vendor** and called by the **Centralised Management Platform (CMP)** to retrieve device data.

### 1. General Technical Standards

To ensure consistent integration, both APIs must adhere to the following baseline standards:

- **Security:** All endpoints require **TLS 1.3** transport and **OAuth 2.0** authentication.
- **Authentication:** Clients must send an `authorization: Bearer <access_token>` header.
- **Time and Date:** All timestamps must follow the **ISO 8601** extended format (e.g., `2025-01-06T14:40:16+08:00`).
- **Rate Limiting:** For these data types, read operations are typically limited to **1 request per second** per client.

---

### 2. Device-004: Query 4S IoT Device Related Data

This API is used to retrieve a paginated list of registered IoT devices based on specific filter criteria.

- **Endpoint:** `GET /api/v1/devices`
- **Request Method:** `GET`
- **Host:** Solution Vendor

#### **Query Parameters**

Parameters are passed as a query string:
| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `category4S` | string | **Yes** | The 4S Category Type code (e.g., `smart-monitoring-device`). |
| `siteId` | string | **Yes** | Vendor-defined unique Site ID used as the key for the site. |
| `cicSiteId` | integer | No | CIC-standard unique site ID for future data exchange. |
| `deviceSn` | string | No | The specific serial number of the device. |
| `startTime` | string | No | Start time for querying the `pushAt` range. |
| `endTime` | string | No | End time for querying the `pushAt` range. |
| `pageNum` | integer | No | Page number (Default: 1). |
| `pageSize` | integer | No | Number of items per page (Default: 10, Max: 200). |

#### **Response Body (Example)**

The response follows the standard pagination query structure and is sorted in **descending order by `pushAt`**.

```json
{
  "code": 10000,
  "msg": "success",
  "data": {
    "list": [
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
    ],
    "totalCount": 215,
    "pageSize": 10,
    "pageNum": 1
  }
}
```

_(Based on)_

---

### 3. Device-005: Query 4S IoT Device Properties by SN

This API retrieves the full details of a **single device** identified by its specific Serial Number (SN).

- **Endpoint:** `GET /api/v1/devices/{deviceSN}`
- **Request Method:** `GET`
- **Host:** Solution Vendor

#### **Request Parameter**

| Parameter  | Type   | Required | Description                                               |
| :--------- | :----- | :------- | :-------------------------------------------------------- |
| `deviceSN` | string | **Yes**  | The serial number of the device (Passed in the URL path). |

#### **Response Body (Example)**

Returns a single object containing the device properties and worker information.

```json
{
  "code": 10000,
  "msg": "success",
  "data": {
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
}
```

_(Based on)_

---

### 4. Reference: Category 4S Codes

When querying, use the standard codes from **Appendix A**:

- `smart-monitoring-device` (Wearables)
- `tower-crane` (Cranes)
- `mobile-plant-operation` (Machinery)
- `ai-monitoring` (Camera AI)
- `confined-space` (Gas sensors)

### 5. Error Handling Standard

All responses follow a consistent error structure:

- **`10000` (Success):** Request completed successfully.
- **`10001` (Invalid param):** Illegal parameters provided.
- **`10002` (Missing parameters):** Required fields like `siteId` were omitted.
- **HTTP 429:** Rate limit has been exceeded.

To better understand the difference, you can think of **Device-004** as a search engine that lists all results for a specific category at a location, whereas **Device-005** is like a specialized scanner that retrieves the exact file for one specific item once you provide its ID.
