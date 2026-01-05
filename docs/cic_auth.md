# CIC SSSS API Framework Baseline v0.12

**Document Version:** 0.12  
**Date:** 22 DEC, 2025  
**Prepared for:** Construction Industry Council  

## 1. Introduction & Objectives
This framework establishes a standardised integration methodology for the seamless exchange of safety, operational, and compliance data between 4S devices, Centralised Management Platforms (CMP), and external stakeholder systems.

**Key Objectives:**
- Unified API standard across vendors.
- Consistent data structure and interoperability.
- Security via OAuth 2.0.
- Real-time safety monitoring and incident detection.

---

## 2. General API Standards

### 2.1 Base URL & Versioning
- **Format:** `https://domain/api/vX/` (e.g., `/api/v1/`).
- Only the major version (X) appears in the URL.

### 2.2 Security & Authentication
- **Protocol:** OAuth 2.0 with Bearer Tokens.
- **Transport:** TLS 1.3 is mandatory.
- **Headers:** Clients must send `authorization: Bearer <access_token>`.

### 2.3 Data Formats
- **Time & Date:** ISO 8601 extended format with time zone offset.
  - Example: `2025-01-06T14:40:16+08:00`.
- **Language:** Multilingual objects keyed by BCP 47 tags (e.g., `en-HK`, `zh-HK`, `zh-CN`).
- **Encoding:** `application/json;charset=UTF-8`.

### 2.4 Performance & Limits
- **Rate Limiting:** HTTP 429 Too Many Requests.
- **Payload Limit:** Max 10 MB per request.
- **Pagination:** Default page size of 10. Metadata includes `totalCount`, `pageSize`, `pageNum`.

---

## 3. Authentication APIs

### TOKEN-001: Get Access Token (Client Credentials)
*Used for machine-to-machine (Server-to-Server) authentication.*
- **Method:** `POST`
- **URL:** `https://domain/oauth/token`
- **Content-Type:** `application/x-www-form-urlencoded`
- **Body Parameters:**
  - `client_id` (string, required)
  - `client_secret` (string, required)
  - `grant_type` (string, required): Fixed value `client_credentials`

### TOKEN-002: Get Access Token (Authorization Code)
*Used for user-interactive authentication.*
**Step 1:** GET `https://domain/oauth/authorize?response_type=code&client_id=...&redirect_url=...`
**Step 2:** POST `https://domain/oauth/token` to exchange code for token.

### TOKEN-003: Get Media Token
*Used by CMP to access multimedia/stream URLs from Solution Vendor.*
- **Method:** `POST`
- **URL:** `https://domain/api/mediaToken`
- **Response:** Returns `access_token` valid for 15 minutes.

---