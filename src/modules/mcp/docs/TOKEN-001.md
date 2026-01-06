# API Reference: TOKEN-001 Get Access Token (Client Credentials)

**Document Version:** Based on CIC SSSS API Framework Baseline v0.12  
**Authentication Type:** OAuth 2.0 (Machine-to-Machine)  
**Grant Type:** `client_credentials`

## 1. Overview
This API enables secure OAuth 2.0 authentication using the **Client Credentials Grant**. It is designed for server-to-server interactions where no user interaction is required (machine-to-machine).

**Host Implementation:**
*   **Push Scenario:** The **CMP Vendor** hosts this endpoint (Solution Vendor calls it to get a token to push data).
*   **Pull Scenario:** The **Solution Vendor** hosts this endpoint (CMP calls it to get a token to query data).

## 2. Endpoint Specification

| Method | URL | Content-Type | TLS Version |
| :--- | :--- | :--- | :--- |
| `POST` | `https://{domain}/oauth/token` | `application/x-www-form-urlencoded` | 1.3 |

## 3. Request Parameters

### 3.1 Headers

| Header | Value | Required | Description |
| :--- | :--- | :--- | :--- |
| `content-type` | `application/x-www-form-urlencoded` | **Yes** | Standard encoding for OAuth token requests. |

### 3.2 Request Body
The body parameters are sent as form-url-encoded data.

| Parameter | Type | Required | Value / Description |
| :--- | :--- | :--- | :--- |
| `client_id` | string | **Yes** | The Client ID provided by the API host (CMP or Solution Vendor). |
| `client_secret` | string | **Yes** | The Client Secret provided by the API host. |
| `grant_type` | string | **Yes** | Fixed value: `client_credentials`. |
| `code` | string | No | Not used for this grant type. |

## 4. Response Body Schema

On success, the API returns a JSON object containing the Bearer token.

| Field | Type | Description |
| :--- | :--- | :--- |
| `access_token` | string | The token string used for subsequent API calls. |
| `refresh_token` | string | Token used to refresh the session (Optional support). |
| `token_type` | string | Fixed value: `Bearer`. |
| `expires_in` | integer | Validity period in seconds (e.g., 3599). |
| `scope` | string | The scope of access granted (e.g., `login`). |

## 5. Examples

### Request Example
*(Note: Data is sent as form fields, not raw JSON)*

```http
POST /oauth/token HTTP/1.1
Host: cmp-domain.com
Content-Type: application/x-www-form-urlencoded

client_id=YOUR_CLIENT_ID&client_secret=YOUR_CLIENT_SECRET&grant_type=client_credentials
```

### Response Example
*[Based on Source 91]*

```json
{
  "access_token": "5bd97253e4a24fd9911bad",
  "refresh_token": "5bd97253e4a24fd991red",
  "token_type": "Bearer",
  "expires_in": 3599,
  "scope": "login"
}
```

## 6. Implementation Notes

1.  **Error Handling Exception:** Unlike other APIs in this framework (which use custom codes like `10001`), this endpoint follows the **pure OAuth 2.0 standard response** for errors (e.g., HTTP 400/401 with standard OAuth error messages).
2.  **Usage:** The resulting `access_token` must be included in the header of subsequent API calls as: `authorization: Bearer <access_token>`.
3.  **Refresh Token:** Support for `refresh_token` in this baseline is optional. If supported, providers should expose the endpoint following RFC 6749.