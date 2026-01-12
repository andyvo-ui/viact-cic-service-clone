# 4S Alert Management API Documentation (Alert-001, Alert-002, Alert-003)

**Document Version:** 0.12 (22 DEC, 2025)  
**System:** Smart Site Safety System (SSSS) API Framework  
**Protocol:** RESTful API via HTTPS

---

## 1. General Integration Standards
The following standards apply to all Alert Management APIs:
*   **Authentication:** OAuth 2.0 with Bearer tokens is mandatory. Use the header `authorization: Bearer <access_token>`.
*   **Security:** BCP 47 compliant TLS 1.3 transport is required for all endpoints.
*   **Rate Limiting:** For alert write operations, the limit is **100 requests per second** per client.
*   **Payload Limit:** Maximum allowed payload size is **10 MB** per request.
*   **Time and Date:** Use ISO 8601 extended format with time zone offsets (e.g., `2025-01-06T14:40:16+08:00`).
*   **Localization:** The `alertMessage` object MUST include Simplified Chinese (`zh-CN`), Traditional Chinese (`zh-HK`), and English (`en-HK`).

---

## 2. API Reference

### Alert-001: Add Alert Info by Event Trigger
Used by the Solution Vendor to push a new alert event to the Centralised Management Platform (CMP).

*   **Endpoint:** `POST /api/v1/alerts`
*   **Host:** CMP Vendor
*   **Request Format:** JSON Array

**Core Body Parameters:**
| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `category4S` | string | **Yes** | 4S Category code (e.g., `smart-monitoring-device`). |
| `siteId` | string | **Yes** | Vendor-defined unique site ID. |
| `deviceSn` | string | **Yes** | Serial number of the detecting device. |
| `pushAt` | string | **Yes** | Time the data is pushed (ISO 8601). |
| `alertProperties` | object | **Yes** | Core alert metadata. |

**`alertProperties` Schema:**
*   `alertId`: Unique identifier for the alert event.
*   `alertType`: Standard alert code (e.g., `fall-detection`).
*   `alertLevel`: `0`-Notification, `1`-Major, `2`-Critical.
*   `alertStatus`: `0`-Unprocessed (Default), `1`-Processing, `2`-Processed.
*   `alertNum`: Numerical value associated with the alert.

---

### Alert-002: Update Alert Info by Event Trigger
Used to update the handling status or details of an existing alert.

*   **Endpoint:** `PATCH /api/v1/alerts/{alertId}`
*   **Host:** CMP Vendor
*   **Note:** The `{alertId}` in the URL path must match the `alertId` in the request body.

**Update Payload Example (JSON):**
```json
{
  "category4S": "smart-monitoring-device",
  "siteId": "1693279120646",
  "alertProperties": {
    "alertId": "30284930284",
    "alertStatus": 2,
    "alertLevel": 1
  },
  "additionalProperties": {
    "processPerson": "AdminUser",
    "processRemarks": "Alert resolved on site."
  }
}
```
*(Based on)*

---

### Alert-003: Push Alert Media by Event Trigger
Used to attach large multimedia files (specifically video evidence) to an alert event.

*   **Endpoint:** `POST /api/v1/alerts/medias`
*   **Host:** CMP Vendor
*   **Request Format:** JSON Array

**Parameters:**
| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `alertId` | string | **Yes** | ID of the alert to which this media belongs. |
| `pushAt` | string | **Yes** | Push time (ISO 8601). |
| `videoUrl` | string | **Yes** | Supported formats: `mp4`, `avi`, `wmv`, `rmvb`. |

---

## 3. Reference Codes

### Standard Alert Levels
| Code | Meaning |
| :--- | :--- |
| `0` | Notification (Default) |
| `1` | Major |
| `2` | Critical |

### Standard Alert Statuses
| Code | Meaning |
| :--- | :--- |
| `0` | Unprocessed (Default) |
| `1` | Processing |
| `2` | Processed |

### Category 4S Codes (Appendix A)
*   `smart-monitoring-device`
*   `tower-crane`
*   `mobile-plant-operation`
*   `ai-monitoring`
*   `confined-space`
*   `lock-key`
*   `scaffold-coupler`
*   `mewp`

---

## 4. Response & Error Handling
All APIs follow a two-tiered response structure.

**Success Response (HTTP 200):**
```json
{
  "code": 10000,
  "msg": "success",
  "data": null
}
```
*(Based on)*

**Common Error Codes (Appendix K):**
| Code | Message | Description |
| :--- | :--- | :--- |
| `10001` | `Invalid param` | Illegal parameters in request. |
| `10002` | `Missing parameters` | Required field (e.g., `siteId`) is missing. |
| `10003` | `Incorrect format` | Incorrect multimedia file format. |
| `429` | `Too Many Requests` | Rate limit exceeded. |

***

**Analogy:** Think of **Alert-001** as a 911 call (sending the initial report), **Alert-002** as a follow-up report from the officer on the scene (updating the case status), and **Alert-003** as providing the dashcam footage as evidence later on.