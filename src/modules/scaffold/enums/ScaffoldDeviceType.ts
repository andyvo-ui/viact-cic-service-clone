/**
 * Scaffold Device Type enum
 * According to CIC docs:
 * - 0: Unknown/Not mapped (default when no mapping available)
 * - 1: 兩分 (Two parts/Two points)
 * - 2: 七仔 (Seven children/Seven points)
 * - 3: 吊繩 (Hanging rope/Sling)
 */
export enum ScaffoldDeviceType {
  UNKNOWN = 0,
  LIANG_FEN = 1, // 兩分
  QI_ZAI = 2, // 七仔
  DIAO_SHENG = 3, // 吊繩
}

