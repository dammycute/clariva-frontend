/** "A1 (75-100%)  B2 (70-74%) ..." from grade boundaries, highest first. */
export function gradeKeyText(boundaries: { name: string; min_pct: number }[]): string {
  const sorted = [...boundaries].sort((a, b) => b.min_pct - a.min_pct);
  return sorted
    .map((b, i) => {
      const top = i === 0 ? 100 : sorted[i - 1].min_pct - 1;
      return `${b.name} (${b.min_pct === top ? top : `${b.min_pct}-${top}`}%)`;
    })
    .join('  ');
}
