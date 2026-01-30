export enum ScaffoldDeviceStatus {
  NORMAL = 'Normal',
  P4_ALERT = 'P4 Alert', // 5° <= Tilt angle <= 15°
  P3_ALERT = 'P3 Alert', // 15° <= Tilt angle <= 45°
  P2_ALERT = 'P2 Alert', // 45° <= Tilt angle <= 60
  P1_ALERT = 'P1 Alert', // Tilt angle > 60°
}
