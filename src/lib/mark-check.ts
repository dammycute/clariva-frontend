/** What was typed in a mark box, checked against its limit. Returns why it cannot be saved. */
export function markProblem(text: string | undefined, max: number): string | null {
  if (text == null || text.trim() === '') return null;
  const value = Number(text);
  if (!Number.isFinite(value)) return 'Enter a number.';
  if (value < 0) return 'A mark cannot be below 0.';
  if (value > max) return `The most is ${max}.`;
  return null;
}
