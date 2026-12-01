/**
 * Today on the person's own calendar, as YYYY-MM-DD. `toISOString()` gives the UTC day, which
 * in Nigeria is still yesterday for the first hour after midnight.
 */
export function today(now: Date = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}
