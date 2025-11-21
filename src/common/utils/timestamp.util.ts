/**
 * Format timestamp to ISO 8601 format with timezone offset
 * Format: YYYY-MM-DDTHH:mm:ss±HH:mm
 * Example: 2025-01-06T14:40:16+08:00
 *
 * @param timestamp Date object, ISO string, or null
 * @returns ISO 8601 formatted string or null if input is null/undefined
 */
export function formatTimestampWithTimezone(
  timestamp: Date | string | null | undefined,
): string | null {
  if (!timestamp) return null;

  const date = timestamp instanceof Date ? timestamp : new Date(timestamp);

  // Check if date is valid
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');

  // Get timezone offset (in minutes, negative for timezones ahead of UTC)
  const offset = -date.getTimezoneOffset();
  const offsetHours = String(Math.floor(Math.abs(offset) / 60)).padStart(
    2,
    '0',
  );
  const offsetMinutes = String(Math.abs(offset) % 60).padStart(2, '0');
  const offsetSign = offset >= 0 ? '+' : '-';

  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}${offsetSign}${offsetHours}:${offsetMinutes}`;
}
