# Alert Type and Measurement Metric Mapping

This document lists all **Alert Type** and **Measurement Metric** mappings implemented in viact-cic-service so the product team can confirm they match CIC specifications.

**Purpose:** Product sign-off on `alertType` and measurement `metricType` mappings before or after integration changes.

**References:**
- CIC SSSS API Framework Baseline (external)

---

## 1. Alert Type Mappings
### 1.1 smart-monitoring-device (Smart Watches)
| Source `event_type`       | CIC `alertType`              |
| ------------------------ | ---------------------------- |
| `high_temperature`       | `abnormal-body-temperature`  |
| `low_temperature`        | `abnormal-body-temperature`  |
| `high_heart_rate`        | `abnormal-heartbeat`         |
| `low_heart_rate`         | `abnormal-heartbeat`         |
| `low_battery`            | `low-battery`                |
| `standstill`             | `standstill-idling-detection`|
| `enter_restricted_zone`  | `restricted-area Intrusion`  |
| `sos`                    | `SOS`                        |
| `fall`                   | `fall-detection`             |
| `health_abnormal`        | `abnormal-blood-pressure`   |
| `worker_missing`         | `worker-missing`             |
| `crowd_density`          | `crowd-density-too high`     |
| `exit_safety_zone`       | `others`                     |
| `watch_off`              | `others`                     |
| `helmet_off`             | `others`                     |
| `clock_in`               | `others`                     |
| `area_in`                | `others`                     |
| `geo_fence`              | `others`                     |
| (any other / unmapped)   | `others`                     |

---

### 1.2 lock-key (Smart Locks)
| Source `alarm_type` (DB) | VIACT meaning           | CIC `alertType`       |
| ------------------------ | ----------------------- | --------------------- |
| 40                       | Rope cut                | `lock-damaged`        |
| 41                       | Vibration               | `motor-abnormality`   |
| 42                       | Unlock for too long     | `unlock-for-long-time`|
| 43                       | Wrong password 5×       | `failed-to-unlock`   |
| 44                       | Invalid card            | `others`              |
| 45                       | Low battery             | `low-battery`         |
| 46                       | Back cover open         | `open-main-unit`      |
| 47                       | Card lock               | `others`              |
| `null` / `undefined`     | —                       | `others`              |
| (any other number)       | —                       | `others`              |

---

### 1.3 ai-monitoring (AI Camera)
| Source `engine`                                 | CIC `alertType`               |
| ----------------------------------------------- | ----------------------------- |
| `driver-fatigue`                                | `fatigued-driving`            |
| `drowsiness`                                    | `fatigued-driving`            |
| `no-driver`                                     | `no-driver`                   |
| `making-or-receiving-phone-calls`               | `receiving-phone-calls`       |
| `smoking`                                       | `smoking-behaviour`           |
| `driver-distraction`                            | `distracted-driving`          |
| `driver-distraction-dzass`                      | `distracted-driving`          |
| `safety-helmet`                                 | `not-wearing-safety-helmet`   |
| `no-safety-helmet`                              | `not-wearing-safety-helmet`   |
| `safety-helmet-dr`                              | `not-wearing-safety-helmet`   |
| `safety-helmet-runtime-3s`                      | `not-wearing-safety-helmet`   |
| `helmet`                                        | `not-wearing-safety-helmet`   |
| `reflective-vest`                               | `not-wearing-reflective-vest` |
| `no-reflective-vest`                            | `not-wearing-reflective-vest` |
| `no-reflective-ves`                             | `not-wearing-reflective-vest` |
| `safety-jacket`                                 | `not-wearing-reflective-vest` |
| `safety-jacket-dr`                              | `not-wearing-reflective-vest` |
| `safety-jacket-runtime-3s`                      | `not-wearing-reflective-vest` |
| `No Safety Jacket`                              | `not-wearing-reflective-vest` |
| `open-flame`                                    | `open-flame`                  |
| `sparking`                                      | `open-flame`                  |
| `hot-work`                                      | `open-flame`                  |
| `open-smoke`                                    | `open-smoke`                  |
| `fire-and-smoke`                                | `open-smoke`                  |
| `danger-zone-tower-crane`                       | `people-in-lifting-range`     |
| `danger-zone-tower-crane-kch`                   | `people-in-lifting-range`     |
| `restricted-area`                               | `restricted-area`             |
| `danger-zone`                                   | `restricted-area`             |
| `danger-zone-blueonly-ymtw`                     | `restricted-area`             |
| `danger-zone-ce1503`                            | `restricted-area`             |
| `danger-zone-cpt-machine`                       | `restricted-area`             |
| `danger-zone-dl`                                | `restricted-area`             |
| `danger-zone-hmos`                              | `restricted-area`             |
| `danger-zone-ktcd`                              | `restricted-area`             |
| `danger-zone-lifting-stk`                       | `restricted-area`             |
| `danger-zone-mix-ymtw`                          | `restricted-area`             |
| `danger-zone-tta3`                              | `restricted-area`             |
| `danger-zone-vimov`                             | `restricted-area`             |
| `cwe-helmet-danger-zone`                        | `restricted-area`             |
| `tsp-helmet-danger-zone`                        | `restricted-area`             |
| `blue-helmet-only`                              | `restricted-area`             |
| `red-helmet-only`                               | `restricted-area`             |
| `white-helmet-only`                             | `restricted-area`             |
| `red-zone`                                      | `restricted-area`             |
| `danger_zone_path`                              | `restricted-area`             |
| `unauthorized`                                  | `restricted-area`             |
| `unauthorized-access-by-face-recognition`       | `restricted-area`             |
| `unauthorized-access-ce2307`                    | `restricted-area`             |
| `unauthorized-access-face`                      | `restricted-area`             |
| `unauthorized-access-fln`                       | `restricted-area`             |
| `unauthorized-access-obayashi`                  | `restricted-area`             |
| `unauthorized-access-swc`                       | `restricted-area`             |
| `unauthorized-driver`                           | `restricted-area`             |
| `unauthorized-driver-dzass`                     | `restricted-area`             |
| `unauthorized-license-plate`                    | `restricted-area`             |
| `unauthorized-machinery-entry`                  | `restricted-area`             |
| `perimeter_intrusion`                           | `restricted-area`             |
| `mechanical-approach`                           | `mechanical-approach`         |
| `anti-collision`                                | `mechanical-approach`         |
| `anti-collision-dr`                             | `mechanical-approach`         |
| `anti-collision-person`                         | `mechanical-approach`         |
| `anti-collision-vehicle`                        | `mechanical-approach`         |
| `barrier-collision`                             | `mechanical-approach`         |
| `bridge-collision`                              | `mechanical-approach`         |
| `height-clearance-bar-collision`                | `mechanical-approach`         |
| `traffic-accident-water-barrier-collision`      | `mechanical-approach`         |
| `traffic-cone_fence_water-barrier`              | `mechanical-approach`         |
| `edge-dangerous-area`                           | `edge-dangerous-area`         |
| `person-near-edge`                              | `edge-dangerous-area`         |
| `open-edge`                                     | `edge-dangerous-area`         |
| `over_edge`                                     | `edge-dangerous-area`         |
| `working-near-edge`                             | `edge-dangerous-area`         |
| `cliff-alert`                                   | `edge-dangerous-area`         |
| `floor-opening`                                 | `edge-dangerous-area`         |
| `floor-opening-not-surrounded-by-barricade`     | `edge-dangerous-area`         |
| `floor-opening-not-surrounded-by-barricade-dr`  | `edge-dangerous-area`         |
| `obstacles-near-floor-opening`                  | `edge-dangerous-area`         |
| `obstacles-near-floor-opening-dr`               | `edge-dangerous-area`         |
| `person-near-unguarded-floor-opening-dr`        | `edge-dangerous-area`         |
| `uncovered-manhole`                             | `edge-dangerous-area`         |
| `lifting-area`                                  | `lifting-area`                |
| `no-outrigger`                                  | `lifting-area`                |
| `no-pad`                                        | `lifting-area`                |
| `no-shackle`                                    | `lifting-area`                |
| `hook`                                          | `lifting-area`                |
| `hook-downwards`                                | `lifting-area`                |
| `hook-upwards`                                  | `lifting-area`                |
| `safe-lifting-3s`                               | `lifting-area`                |
| `worker_under_load`                             | `lifting-area`                |
| `machinery-speeding`                            | `machinery-speeding`          |
| `overspeed`                                     | `machinery-speeding`          |
| `speed-limit`                                   | `machinery-speeding`          |
| `speed-limit-estimation`                        | `machinery-speeding`          |
| `safety-belt`                                   | `not-wearing-safety-belt`     |
| `no-safety-belt`                                | `not-wearing-safety-belt`     |
| `lifting-height`                                | `others`                      |
| `lifting-height-exceeding-the-authorized-limit` | `others`                      |
| `others`                                        | `others`                      |
| `mobile-plant-intrusion`                        | `too-close-distance`          |

---

### 1.4 confined-space (Gas Sensors)
| Source `messages` (first value) | CIC `alertType`    |
| ------------------------------- | ------------------ |
| `humidity`                      | `humidity-alert`   |
| `temperature`                   | `temperature-alert`|
| `co`                           | `co-alert`         |
| `co2`                          | `co2-alert`        |
| `o2`                           | `o2-alert`         |
| `ch2o`, `hcho`                 | `hcho-alert`       |
| `tvoc`                         | `tvoc-alert`       |
| `pm25`, `pm2`                  | `pm25-alert`       |
| `pm10`                         | `pm10-alert`       |
| `h2c`                          | `h2c-alert`        |
| `ch4`                          | `ch4-alert`        |
| `windspeed`, `wind_speed`      | `windSpeed`        |
| `lel`                          | `lel`              |
| `illuminance`                  | `Illuminance`      |
| (empty / null / undefined)      | `others`           |
| **`h2s`**                      | **`others`** (not in map; confirm with product) |
| (any other string)             | `others`           |

---

### 1.5 e-permit (Permit)
| Source `PermitLogTypes` | CIC `alertType`   |
| ----------------------- | ----------------- |
| `EXPIRED`               | `expiration`      |
| `STATUS_CHANGED`        | `status_change`   |
| All other log types     | `others`          |

---

### 1.6 mewp (Mobile Elevating Work Platforms)
| Source `type`   | CIC `alertType`  |
| --------------- | ---------------- |
| `low-battery`   | `low-battery`    |
| `obstacles`     | `obstacles`      |
| `stop-at-top`   | `stop-at-top`    |
| `others`        | `others`         |
| (any other)     | sent as-is       |

---

### 1.7 digitalised-tracking-system (Plant / Tool Alerts)
| Source `alert_type` | Condition | CIC `alertType`              |
| -------------------- | --------- | ---------------------------- |
| `reminder`           | cert_to expired OR last maintenance > 90 days OR inventory status = EXPIRED | `failure-inspect-on-time` |
| `reminder`           | otherwise | `check-reminders`            |
| `expired`            | —         | `certificate-expiration`     |
| (other / unknown)    | —         | `others`                     |

---

### 1.8 smart-gate
| Source `inout_type` | CIC `alertType` |
| ------------------- | --------------- |
| `in`                | `in`            |
| `out`               | `out`           |

---

## 2. Measurement Metric Mappings
### 2.1 smart-monitoring-device (Smart Watches)
| Source field     | metricType       | unit        | dataType | Key / Additional |
| ---------------- | ---------------- | ----------- | -------- | ---------------- |
| `heart_rate`     | `heartRate`      | bpm, /min   | number   | Key              |
| `temperature`    | `bodyTemperature`| Cel (°C)    | number   | Key              |
| `battery`        | `battery`       | %           | number   | Key              |
| `latitude`+`longitude` | `location` | {lat,long} | object   | Key              |
| `online_status`  | `onlineStatus`   | —           | boolean  | Key (implied)    |
| `systolic`       | `systolic`      | mm[Hg]      | number   | Additional        |
| `diastolic`      | `diastolic`     | mm[Hg]      | number   | Additional        |
---

### 2.2 lock-key (Smart Locks)
| Source field       | metricType       | unit | dataType | Key / Additional |
| ------------------ | ---------------- | ---- | -------- | ---------------- |
| `lock_status`      | `lockEvent`      | -    | string   | Key              |
| `battery`          | `battery`        | %    | number   | Optional         |
| `online_status`    | `onlineStatus`   | -    | boolean  | Optional         |
| `signal_strength`  | `signalStrength` | %    | number   | Optional (default 100) |
---

### 2.3 confined-space (Gas Sensors)
| Source field           | metricType    | unit   | dataType | Key / Additional |
| ---------------------- | ------------- | ------ | -------- | ---------------- |
| `temperature_reading`   | `temperature` | Cel (°C) | number | Key              |
| `o2_reading`           | `o2`         | %VOL   | number   | Key              |
| `co_reading`           | `co`         | ppm    | number   | Key              |
| `co2_reading`          | `co2`        | ppm    | number   | Key              |
| `pm25_reading`         | `pm25`       | µg/m³  | number   | Key              |
| `pm10_reading`, `pm10` | `pm10`       | µg/m³  | number   | Key              |
| `h2s_reading`          | `h2s`        | ppm    | number   | Key              |
| `ch4_reading`          | `ch4`        | %VOL   | number   | Key              |
| `lel_reading`          | `lel`        | %LEL   | number   | Key              |
| `humidity_reading`     | `humidity`   | %RH    | number   | Additional        |
| `windSpeed_reading`    | `windSpeed`  | m/s    | number   | Additional        |
| `illuminance_reading`  | `Illuminance`| lux    | number   | Additional        |
| `offline_reading`      | `onlineStatus` | —    | boolean  | — (0 = online, >0 = offline) |

---

### 2.4 scaffold-coupler
| Source field           | metricType       | unit | dataType | Key / Additional |
| ---------------------- | ---------------- | ---- | -------- | ---------------- |
| `battery_percentage`   | `battery`        | %    | number   | Key (primary)    |
| `angle`               | `angle`          | deg  | number   | Additional       |
| `angle_deviation`     | `angleDeviation` | deg | number   | Additional       |
| `temperature`          | `temperature`    | Cel  | number   | Additional       |
| `humidity`            | `humidity`       | %    | number   | Additional       |
| `pressure`             | `pressure`       | Pa   | number   | Additional       |
| `normal_angle`         | `normalAngle`    | deg  | number   | Additional       |

---