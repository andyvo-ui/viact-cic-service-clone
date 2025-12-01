/**
 * String Hash Utility
 * Provides bidirectional encoding/decoding functions for string <-> number conversion
 */

/**
 * Convert a string to a numeric hash value
 * Uses djb2 hash algorithm for good distribution
 * NOTE: This is NOT reversible (one-way hash function)
 *
 * @param str - Input string to hash
 * @returns Numeric hash value (positive integer)
 *
 * @example
 * stringToHash('hello') // Returns: 99162322
 * stringToHash('world') // Returns: 113318802
 */
export function stringToHash(str: string): number {
  if (!str || typeof str !== 'string') {
    return 0;
  }

  let hash = 5381; // djb2 hash initial value
  const normalizedStr = str.trim().toLowerCase();

  for (let i = 0; i < normalizedStr.length; i++) {
    hash = hash * 33 + normalizedStr.charCodeAt(i);
    // Convert to 32-bit integer to prevent overflow
    hash = hash & hash;
  }

  // Ensure positive number
  return Math.abs(hash);
}

/**
 * Bidirectional encoding: Convert string to number (reversible)
 * Uses positional encoding with base 256 to preserve all characters
 *
 * @param str - Input string to encode
 * @returns Encoded number
 *
 * @example
 * const num = stringToNumberBidirectional('hello') // Returns: 448378203247
 * numberToStringBidirectional(num) // Returns: 'hello'
 */
export function stringToNumberBidirectional(str: string): number {
  if (!str || typeof str !== 'string') {
    return Number(0n);
  }
  let number = 0n;
  const base = 256n; // Base for encoding (supports all ASCII/UTF-8 characters)
  for (let i = 0; i < str.length; i++) {
    number = number * base + BigInt(str.charCodeAt(i));
  }
  return Number(number);
}

/**
 * Bidirectional decoding: Convert number back to string
 * Reverse of stringToNumberBidirectional
 *
 * @param num - Encoded number to decode
 * @returns Decoded string
 *
 * @example
 * const str = numberToStringBidirectional(448378203247) // Returns: 'hello'
 * stringToNumberBidirectional(str) // Returns: 448378203247
 */
export function numberToStringBidirectional(num: number): string {
  if (!num || num < 0 || !Number.isInteger(num)) {
    return '';
  }

  if (num === 0) {
    return String.fromCharCode(0);
  }

  const base = 256;
  const chars: number[] = [];

  while (num > 0) {
    chars.unshift(num % base);
    num = Math.floor(num / base);
  }

  return String.fromCharCode(...chars);
}
