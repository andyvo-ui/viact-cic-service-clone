# API Reference: Alert-003 Push Alert Media

**Document Version:** Based on CIC SSSS API Framework Baseline v0.12  
**Type:** Push API (Solution Vendor to CMP)  
**Method:** `POST`  
**Rate Limit:** 100 requests/second per client (Write operations)

## 1. Overview
This API allows the Solution Vendor to attach large multimedia files (specifically video evidence) to an existing alert event. Unlike **Alert-001** (which handles metadata and small snapshots), this endpoint is designed for video files (e.g., MP4, AVI).

This serves as a "late-binding" mechanism—you usually call this *after* the video file has been generated and stored on the Vendor's server, referencing the `alertId` sent in the initial trigger.

## 2. Endpoint Specification

| Method | URL | Content-Type | TLS Version |
| :--- | :--- | :--- | :--- |
| `POST` | `https://{domain}/api/v1/alerts/medias` | `application/json;charset=UTF-8` | 1.3 |

## 3. Request Headers

| Header | Value | Required | Description |
| :--- | :--- | :--- | :--- |
| `authorization` | `Bearer <access_token>` | **Yes** | OAuth 2.0 token provided by the Solution Vendor. |
| `content-type` | `application/json;charset=UTF-8` | **Yes** | Standard JSON encoding. |

## 4. Request Body Schema

The body must be a **JSON Array** to support batching.

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `alertId` | string | **Yes** | The unique ID of the alert (Must match the ID sent in **Alert-001**). |
| `pushAt` | string | **Yes** | Time the media link is pushed (ISO 8601). |
| `videoUrl` | string | **Yes** | The full URL to access/download the video file. |

**Supported Video Formats:** `mp4`, `avi`, `wmv`, `rmvb`.

## 5. Payload Example
*[Based on Source 210]*

```json
[
  {
    "alertId": "40384093843",
    "pushAt": "2025-01-01T19:00:02+08:00",
    "videoUrl": "https://vendor-storage.com/videos/alert_40384093843.mp4"
  },
  {
    "alertId": "40384093844",
    "pushAt": "2025-01-01T19:00:02+08:00",
    "videoUrl": "https://vendor-storage.com/videos/alert_40384093844.mp4"
  }
]
```

## 6. Response Codes
*Source: Appendix K*

| Code | Message | Description |
| :--- | :--- | :--- |
| `10000` | `success` | Media link attached successfully. |
| `10001` | `Invalid param` | Request format error. |
| `10002` | `Missing parameters` | Missing `alertId` or `videoUrl`. |
| `10003` | `Multimedia file format incorrect` | The URL points to an unsupported file type. |

## 7. Implementation Notes

1.  **Security (Token-003):** While this API pushes the *URL*, the CMP needs permission to download the actual file.
    *   According to **Section 2.5 (Multimedia File Access Control)**, the CMP will likely request a "Media Token" from the Solution Vendor (via `TOKEN-003`) and append it to the URL you provide here (e.g., `.../video.mp4?token=xyz`).
    *   Ensure your file storage server validates these tokens if implemented.
2.  **Timing:** This API is typically called *after* `Alert-001`. If the video takes time to process/upload, you can send `Alert-001` immediately (for real-time notification) and call `Alert-003` asynchronously once the `videoUrl` is ready.
3.  **Timezone:** Ensure `pushAt` uses the ISO 8601 extended format with the correct offset (e.g., `+08:00`).