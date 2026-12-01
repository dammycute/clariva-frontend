// A spreadsheet runs a cell as a formula when it starts with one of these, even after spaces.
const FORMULA_START = /^[\s]*[=+\-@]|^[\t\r\n]/;
// One plain number, such as -5 or +2348012345678, cannot call anything.
const PLAIN_NUMBER = /^[+-]?\d+(\.\d+)?$/;

/** A leading apostrophe makes the spreadsheet show the cell as text. */
export function safeCell(value: string): string {
  return FORMULA_START.test(value) && !PLAIN_NUMBER.test(value) ? `'${value}` : value;
}

export function toCsv(headers: string[], rows: string[][]): string {
  const quote = (c: string) => `"${safeCell(String(c)).replace(/"/g, '""')}"`;
  return [headers.join(','), ...rows.map(r => r.map(quote).join(','))].join('\n');
}

export function downloadCsv(filename: string, headers: string[], rows: string[][]) {
  const blob = new Blob(['\uFEFF' + toCsv(headers, rows)], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
