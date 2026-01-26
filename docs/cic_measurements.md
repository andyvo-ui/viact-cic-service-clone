### 1. Base Measurement DTO Structure
All continuous data pushed via the **Measurement-001** API follows this core structure:

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `category4S` | string | **Yes** | Type code from Appendix A (e.g., `smart-monitoring-device`). |
| `siteId` | string | **Yes** | Vendor-defined unique Site ID. |
| `deviceSn` | string | **Yes** | Device Serial Number. |
| `pushAt` | string | **Yes** | Data push time in **ISO 8601** (e.g., `2025-01-06T10:30:00+08:00`). |
| `measurements` | array | **Yes** | An array of specific metric objects (see below). |

**Internal Measurement Object Schema:**
*   **`metricType`**: The specific metric name (e.g., `heartRate`).
*   **`dataType`**: Format of the value (`string`, `number`, `integer`, `object`, or `boolean`).
*   **`value`**: The actual reading.
*   **`unit`**: The unit of measure, ideally following **UCUM standards**.
*   **`observedAt`**: Time the measurement was taken (ISO 8601).

---

### 2. Metric Fields by Category (category4S)
Below are the `metricType` definitions required for each DTO. **Bolded** metrics indicate they are **4S Required** by the framework.

#### **A. Smart Monitoring Device (`smart-monitoring-device`)**
*Used for wearables like smartwatches or helmets.*

| metricType | dataType | unit | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| **`heartRate`** | number | `/min` | **Yes** | Heart rate in beats per minute. |
| **`bodyTemperature`** | number | `Cel` | **Yes** | Body temperature in Celsius. |
| **`location`** | object | `{lat, long}` | **Yes** | JSON object with `longitude` and `latitude`. |
| **`onlineStatus`** | boolean | - | **Yes** | Device connectivity status. |
| `systolic` | number | `mm[Hg]` | No | Systolic blood pressure. |
| `diastolic` | number | `mm[Hg]` | No | Diastolic blood pressure. |
| `battery` | number | `%` | No | Device battery level. |
| `signalStrength` | number | `%` | No | Network signal strength. |

#### **B. Confined Space (`confined-space`)**
*Used for environmental and gas monitoring in restricted areas.*

| metricType | dataType | unit | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| **`temperature`** | number | `Cel` | **Yes** | Ambient temperature. |
| **`o2`** | number | `%VOL` | **Yes** | Oxygen concentration. |
| **`pm10`** | number | `ug/m3` | **Yes** | Particulate matter PM10. |
| **`pm25`** | number | `ug/m3` | **Yes** | Particulate matter PM2.5. |
| **`h2s`** | number | `ppm` | **Yes** | Hydrogen Sulfide concentration. |
| **`co`** | number | `ppm` | **Yes** | Carbon Monoxide concentration. |
| **`co2`** | number | `ppm` | **Yes** | Carbon Dioxide concentration. |
| **`ch4`** | number | `%VOL` | **Yes** | Methane concentration. |
| **`lel`** | number | `%LEL` | **Yes** | Lower Explosive Limit. |
| `humidity` | number | `%RH` | No | Relative humidity. |
| `Illuminance` | number | `Lux` | No | Light intensity. |
| `windSpeed` | number | `m/s` | No | Wind speed. |

#### **C. Machinery & Monitoring**
*Includes `tower-crane`, `mobile-plant-operation`, and `ai-monitoring`.*

| category4S | metricType | dataType | unit | Description |
| :--- | :--- | :--- | :--- | :--- |
| **tower-crane** | `location` | object | `{lat, long}` | GPS location of the crane. |
| | `onlineStatus` | boolean | - | Connection status. |
| **mobile-plant**| `location` | object | `{lat, long}` | GPS location of the plant. |
| | `onlineStatus` | boolean | - | Connection status. |
| | `workingStatus` | boolean | - | Operating status. |
| | `handbrakeStatus`| boolean | - | Brake engagement status. |
| **ai-monitoring**| `location` | object | `{lat, long}` | Location of the AI camera. |
| | `onlineStatus` | boolean | - | Connection status. |

#### **D. Specialized IoT Devices**
*Includes `lock-key` and `scaffold-coupler`.*

| category4S | metricType | dataType | unit | Required | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **lock-key** | **`lockEvent`** | string | - | **Yes** | Value: `"locked"` or `"unlocked"`. |
| | `battery` | number | `%` | No | Lock battery level. |
| | `signalStrength`| number | `%` | No | Connection strength. |
| **scaffold-coupler**| `location` | object | `deg` | No | Tilt/Orientation coordinates. |
| | `battery` | string | `%` | No | Battery percentage. |

---