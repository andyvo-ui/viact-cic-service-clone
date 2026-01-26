# API Documentation: Site & Category Information

**Document Version:** 0.12
**Integration Type:** Pull Scenario (CMP queries data from the Solution Vendor)

---

## 1. General Standards
To ensure successful integration, the following standards must be followed for both endpoints:
*   **Security:** Requires **TLS 1.3** and **OAuth 2.0** with bearer tokens.
*   **Header:** Clients must send `authorization: Bearer <access_token>`.
*   **Data Format:** Responses use the **standardized JSON structure**.
*   **Time Format:** Timestamps follow **ISO 8601** (e.g., `2025-01-06T14:40:16+08:00`).

---

## 2. CMP-001: Query the List of Site Information
This API provides a hierarchical list of sites with detailed metadata, allowing for system discovery and synchronization.

*   **Endpoint:** `GET /api/v1/basicInfo/queryOrgInfoList`
*   **Host:** Solution Vendor
*   **Sorting:** Sorted in descending order by `createTime` by default.

### Request Parameters (Query String)
| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `pageNum` | integer | No | Page number (Default: 1). |
| `pageSize` | integer | No | Items per page (Default: 10). |

### Response Data (List Description)
Each item in the `list` contains:
*   **`siteId`**: Unique ID defined by the vendor (primary key).
*   **`cicSiteId`**: Unique ID provided by CIC for cross-platform exchange.
*   **`fullName`**: The full name of the construction site.
*   **`address`**: Multilingual object (`en-HK`, `zh-HK`, `zh-CN`).
*   **`coordinateSystem`**: GPS format used (WGS-84 or HK1980).
*   **`longitude` / `latitude`**: Precise GPS coordinates.
*   **`projectStatus`**: `1`-Preparation, `2`-Under construction, `3`-Suspended, `4`-Completed.

**Example Response Excerpt:**
```json
{
  "code": 10000,
  "msg": "success",
  "data": {
    "list": [{
      "siteId": "868655077658238",
      "cicSiteId": 58444354895,
      "fullName": "Foundation Project of XXX Road",
      "coordinateSystem": "WGS-84",
      "longitude": "114.366421",
      "latitude": "22.711811"
    }],
    "totalCount": 215
  }
}
```

---

## 3. Category4S-001: List All Available 4S Categories
This API retrieves all 4S device categories supported by the vendor, including their specific measurement fields.

*   **Endpoint:** `GET /api/v1/category4s`
*   **Host:** Solution Vendor

### Request Parameters
*   **Header:** `authorization: Bearer <access_token>`.
*   **Body:** No parameters required for this `GET` request.

### Response Data (List Description)
*   **`category4S`**: The type code (e.g., `smart-monitoring-device`).
*   **`description`**: Explanation of the category's purpose.
*   **`measurementFields`**: An array of monitoring fields including `name`, `dataType`, and `unit`.

**Example Response Excerpt:**
```json
{
  "code": 10000,
  "msg": "success",
  "data": {
    "list": [
      {
        "category4S": "smart-monitoring-device",
        "description": "Wearable devices for worker health and safety monitoring",
        "measurementFields": [
          { "name": "heartRate", "dataType": "number", "unit": "/min" },
          { "name": "bodyTemperature", "dataType": "number", "unit": "Cel" }
        ]
      }
    ]
  }
}
```

---

## 4. Implementation Notes & Error Codes
*   **Rate Limiting:** Queries are typically subject to rate limits. If exceeded, the API returns **HTTP 429**.
*   **Pagination:** Responses include `totalCount`, `pageNum`, and `pageSize` to help clients navigate large datasets.
*   **Error Handling:** Common codes include `10001` (Invalid param) and `10002` (Missing parameters).

**Clarification:** Would you like me to also provide the **Appendix A** code table for a full list of category types to use with these APIs?