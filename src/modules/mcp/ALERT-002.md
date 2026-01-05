# API Reference: Alert-002 Update Alert Info

**Document Version:** Based on CIC SSSS API Framework Baseline v0.12  
**Type:** Push API (Solution Vendor to CMP)  
**Method:** `PATCH`  
**Rate Limit:** 100 requests/second per client (Write operations)

## 1. Overview
This API is used by the Solution Vendor to update the status or details of an existing alert in the CMP. It is commonly used to change an alert status from "Unprocessed" to "Processed" after an operator handles the event, or to append processing remarks.

## 2. Endpoint Specification

| Method | URL | Content-Type | TLS Version |
| :--- | :--- | :--- | :--- |
| `PATCH` | `https://{domain}/api/v1/alerts/{alertId}` | `application/json;charset=UTF-8` | 1.3 |

*Note: The `{alertId}` must be included in the URL path.*

## 3. Request Headers

| Header | Value | Required | Description |
| :--- | :--- | :--- | :--- |
| `authorization` | `Bearer <access_token>` | **Yes** | OAuth 2.0 token provided by the Solution Vendor. |
| `content-type` | `application/json;charset=UTF-8` | **Yes** | Standard JSON encoding. |

## 4. Request Body Schema

Since this is a `PATCH` request, usually only the mandatory identification fields and the fields being updated are required.

### 4.1 Root Parameters

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `category4S` | string | **Yes** | The 4S device category code (e.g., `smart-monitoring-device`). |
| `siteId` | string | **Yes** | Vendor-defined unique Site ID. |
| `cicSiteId` | integer | No | CIC-provided Site ID. |
| `deviceSn` | string | No | Device Serial Number (Optional for update). |
| `pushAt` | string | No | Data push time (Optional for update). |
| `alertProperties` | object | No | Wrapper for alert details (See below). |
| `additionalProperties` | object | No | Wrapper for handling details (See below). |

### 4.2 Alert Properties (`alertProperties`)
Used to update the status or level of the alert.

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `alertId` | string | **Yes** | The unique ID of the alert (Must match URL path). |
| `alertStatus` | integer | No | `0`: Unprocessed, `1`: Processing, `2`: Processed. |
| `alertLevel` | integer | No | `0`: Notification, `1`: Major, `2`: Critical. |
| `alertMessage` | object | No | Multilingual message object (if message needs update). |

### 4.3 Additional Properties (`additionalProperties`)
Used to attach processing information (who handled it and when).

| Field | Type | Description |
| :--- | :--- | :--- |
| `processTime` | string | Time the alert was processed (ISO 8601). |
| `processPerson` | string | Name/ID of the person handling the alert. |
| `processRemarks` | string | Remarks or notes regarding the resolution. |

## 5. Payload Example

### Scenario: Updating Alert Status to "Processed"
*[Based on Source 207]*

**Request URL:**  
`PATCH https://cmp-domain.com/api/v1/alerts/30284930284`

**Request Body:**
```json
{
  "category4S": "smart-monitoring-device",
  "siteId": "1693279120646",
  "cicSiteId": 594958493849,
  "deviceSn": "868655077658237",
  "pushAt": "2025-01-06T14:40:16+08:00",
  "alertProperties": {
    "alertId": "30284930284",
    "alertStatus": 2,
    "alertType": "abnormal-body-temperature",
    "alertLevel": 0
  },
  "additionalProperties": {
    "processTime": "2025-01-06T14:40:16+10:00",
    "processPerson": "AdminUser",
    "processRemarks": "This alert has been handled and verified."
  }
}
```

## 6. Reference Codes

### Alert Status Codes (`alertStatus`)
*Source: Section 6.2.1 / 6.2.2*

| Code | Status | Meaning |
| :--- | :--- | :--- |
| `0` | Unprocessed | Default state when alert is first created. |
| `1` | Processing | Alert is currently being investigated/handled. |
| `2` | Processed | Alert has been resolved or closed. |

### Response Codes
*Source: Appendix K*

| Code | Message | Description |
| :--- | :--- | :--- |
| `10000` | `success` | Update successful. |
| `10001` | `Invalid param` | Request format error. |
| `10002` | `Missing parameters` | Missing mandatory fields (e.g., `siteId` or `alertId`). |
| `404` | `Not found` | The `alertId` provided does not exist in the system. |

## 7. Implementation Notes
1.  **Redundancy:** The `alertId` is required in both the URL path and the `alertProperties` body object. Ensure they match.
2.  **Partial Updates:** Since this is a PATCH method, you do not need to resend the entire alert object (e.g., images, original metric values) unless they are being modified. However, `category4S` and `siteId` are mandatory for routing purposes.
3.  **Concurrency:** When updating `alertStatus`, ensure the `processTime` is recorded accurately to maintain an audit trail of when the event was resolved.