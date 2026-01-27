This document is aligned with **CIC SSSS API Framework Baseline v0.12** for **Software Data Management (Section 5.2)** and **Appendix C (Software Data Field Table)**.

---

## SOFTWARE DATA MANAGEMENT

### Supported Software Category 4S Types

Baseline v0.12 (Appendix A) `category4S` enum values:

| Category 4S type (software) |
| --------------------------- |
| `e-permit`                  |
| `digitalised-tracking-system` |
| `vr-training`               |

> Note: In baseline v0.12, `category4S` is part of the **URL path** for software APIs and the `id` in the URL represents the software-specific ID (e.g., `epermitId`, `machineId`, `trainingId`).

---

## Common API Group (Baseline v0.12)

```
POST   /api/v1/software/{category4S}
PATCH  /api/v1/software/{category4S}/{id}
DELETE /api/v1/software/{category4S}/{id}
GET    /api/v1/software/{category4S}
GET    /api/v1/software/{category4S}/{id}
```

### Common Headers

| Header          | Required | Example                                 |
| --------------- | -------- | ---------------------------------------- |
| authorization   | true     | `Bearer <access_token>`                  |
| content-type    | true     | `application/json;charset=UTF-8`         |

### Common Response Envelope

| Field | Type    | Description |
| ----- | ------- | ----------- |
| code  | integer | Response code |
| msg   | string  | Response message |
| data  | any     | Payload (or `null`) |

Success example:

```json
{
  "code": 10000,
  "msg": "success",
  "data": null
}
```

---

## 1) E-PERMIT (Appendix C aligned)

### 1.1 Data Schema – `epermitProperties`

#### Core Fields

| Field          | Type    | Required | Description |
| -------------- | ------- | -------- | ----------- |
| epermitId      | string  | true     | E-permit ID (e.g., `E-Permit-001`) |
| epermitName    | string  | true     | E-permit name (e.g., `Hot Works Permit`) |
| epermitUrl     | string  | true     | URL to the PDF file |
| epermitStatus  | integer | true     | E-permit status |
| expirationTime | string  | true     | Expiry date-time (ISO 8601) |
| createTime     | string  | true     | Creation date-time (ISO 8601) |

#### `epermitStatus` enum (Baseline v0.12)

| Value | Meaning |
| ----- | ------- |
| 1     | Applied for |
| 2     | Under Approval |
| 3     | Effective |
| 4     | Cancelled |
| 5     | Expired but Not Cancelled |
| 6     | Draft |
| 7     | Pending |
| 8     | Approved |
| 9     | Rejected |
| 10    | In Revision |
| 11    | On Hold |
| 12    | Completed |
| 13    | Archived |

---

## 2) DIGITALIZED-TRACKING-SYSTEM (Appendix C aligned)

### 2.1 Data Schema – `plantToolProperties`

#### Core Fields (selected)

| Field                | Type    | Required | Description |
| -------------------- | ------- | -------- | ----------- |
| deviceSn             | string  | true     | Device serial number (e.g., `SN123456`) |
| deviceStatus         | integer | false    | Status of the device |
| machineId            | string  | true     | Machine ID (e.g., `M001`) |
| machineType          | integer | true     | Type of machine (coded integer) |
| type                 | integer | true     | Specific equipment type (coded integer) |
| operators            | string  | false    | Operator names (comma-separated) |
| entryDate            | string  | false    | Entry date-time (ISO 8601) |
| departureDate        | string  | false    | Departure date-time (ISO 8601) |
| checkStatus          | integer | false    | 0=Pending inspection, 1=Inspection Passed, 2=Inspection failed |
| imageUrl             | string  | false    | Tool image URL |
| model                | string  | false    | Model |
| safeLoad             | string  | false    | Mechanical load limit |
| brand                | string  | false    | Brand |
| voltage              | integer | false    | Voltage specification |
| manufacturer         | string  | false    | Manufacturer name |
| manufactureDate      | string  | false    | Manufacture date (YYYY-MM-DD) |
| certificateNumber    | string  | false    | Certificate number |
| certificateStartDate | string  | false    | Certificate start date (YYYY-MM-DD) |
| certificateEndDate   | string  | false    | Certificate end date (YYYY-MM-DD) |
| certificateStatus    | integer | false    | Certificate status |
| inspectorId          | integer | false    | Inspector ID |
| inspectorName        | string  | false    | Inspector name |
| creator              | string  | false    | Creator name |
| createTime           | string  | false    | Record creation time (ISO 8601) |

#### `certificateStatus` enum (Baseline v0.12)

| Value | Meaning |
| ----- | ------- |
| 0     | normal |
| 1     | Expired |
| 2     | Expires in 7 days |
| 3     | Expires in 30 days |
| 4     | Expires in half a year |
| 5     | Expires in 1 year |

#### `voltage` enum (Baseline v0.12)

| Value | Meaning |
| ----- | ------- |
| 1     | 110V |
| 2     | 220V |
| 3     | 380V |
| 4     | rechargeable |

---

## Software-001 Add software related data

### Endpoint

- **Method**: `POST`
- **URL**: `/api/v1/software/{category4S}`
- **Body shape**: **array**

### Request Body (E-PERMIT example)

```json
[
  {
    "siteId": "1693279120646",
    "cicSiteId": 4338493849,
    "epermitProperties": {
      "epermitId": "8403438443",
      "epermitName": "xxx e-permit 1",
      "epermitUrl": "https://xxxxx.pdf",
      "epermitStatus": 1,
      "expirationTime": "2025-01-10T00:00:01+08:00",
      "createTime": "2025-05-16T09:00:01+08:00"
    }
  }
]
```

---

## Software-002 Update software related data

### Endpoint

- **Method**: `PATCH`
- **URL**: `/api/v1/software/{category4S}/{id}`
- **Note**: `{id}` is the software-specific ID (`epermitId`, `machineId`, `trainingId`).

### Request Body (E-PERMIT example)

```json
{
  "siteId": "1693279120646",
  "cicSiteId": 4338493849,
  "epermitProperties": {
    "epermitName": "xxx e-permit 1",
    "epermitUrl": "https://xxxxx.pdf",
    "epermitStatus": 1,
    "expirationTime": "2025-01-10T00:00:01+08:00",
    "createTime": "2025-05-16T09:00:01+08:00"
  }
}
```

---

## Software-003 Delete software related data

### Endpoint

- **Method**: `DELETE`
- **URL**: `/api/v1/software/{category4S}/{id}`
- **Note**: `{id}` is the software-specific ID (`epermitId`, `machineId`, `trainingId`).

---

## Software-004 Query software related data (paginated)

This API returns a paginated list of software records for a given site and Category 4S type.

### Endpoint

- **Method**: `GET`
- **URL**: `/api/v1/software/{category4S}`
- **Query parameters** (passed as query string): `category4S`, `siteId`, `cicSiteId`, `pageNum`, `pageSize`

### Response shape (baseline)

`data` is an object containing:

| Field      | Type    | Description |
| ---------- | ------- | ----------- |
| list       | array   | Data of the current page |
| totalCount | integer | Total number of items |
| pageSize   | integer | Items per page |
| pageNum    | integer | Page number |

List sorting: **descending by createTime** by default.

Response example (E-PERMIT):

```json
{
  "code": 10000,
  "msg": "success",
  "data": {
    "list": [
      {
        "siteId": "1693279120646",
        "cicSiteId": 4338493849,
        "softwareProperties": {
          "epermitId": "8403438443",
          "epermitName": "xxx e-permit 1",
          "epermitUrl": "https://xxxxx.pdf",
          "epermitStatus": 1,
          "expirationTime": "2025-01-10T00:00:01+08:00",
          "createTime": "2025-05-16T09:00:01+08:00"
        }
      }
    ],
    "totalCount": 215,
    "pageSize": 10,
    "pageNum": 1
  }
}
```

---

## Software-005 Query software properties by ID

This API returns the full details of a single software record by its ID (such as `epermitId`, `machineId`, or `trainingId`).

### Endpoint

- **Method**: `GET`
- **URL**: `/api/v1/software/{category4S}/{id}`
- **Note**: `{id}` is the software-specific ID (`epermitId`, `machineId`, `trainingId`).

### Response example (E-PERMIT)

```json
{
  "code": 10000,
  "msg": "success",
  "data": {
    "siteId": "1693279120646",
    "cicSiteId": 4338493849,
    "epermitProperties": {
      "epermitId": "8403438443",
      "epermitName": "xxx e-permit 1",
      "epermitUrl": "https://xxxxx.pdf",
      "epermitStatus": 1,
      "expirationTime": "2025-01-10T00:00:01+08:00",
      "createTime": "2025-05-16T09:00:01+08:00"
    }
  }
}
```
