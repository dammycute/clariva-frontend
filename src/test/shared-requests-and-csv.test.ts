import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { safeCell, toCsv } from '@/lib/csv';

const SRC = join(process.cwd(), 'src');
const files = (dir: string): string[] => readdirSync(dir).flatMap(name => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : [];
});

describe('calls to the server', () => {
  // api.ts renews an expired sign-in and shows errors. offline-shell.ts reads our own page.
  const allowed = ['lib/api.ts', 'lib/offline-shell.ts'];

  it('all go through lib/api.ts', () => {
    const direct = files(SRC)
      .map(path => relative(SRC, path).split(sep).join('/'))
      .filter(name => !name.startsWith('test/') && !allowed.includes(name))
      .filter(name => /(?<![.\w])(window\.)?fetch\(/.test(readFileSync(join(SRC, name), 'utf8')));
    expect(direct).toEqual([]);
  });
});

describe('spreadsheet downloads', () => {
  it.each([
    '=HYPERLINK("http://bad.example","open")', '+SUM(A1:A9)', '-2+3+cmd|x', '@SUM(1)',
    '\t=1+1', '\r=1+1', '   =1+1', '\n=1+1', '+234-801-234', '=1',
  ])('stops %j running as a formula', value => {
    expect(safeCell(value)).toBe(`'${value}`);
  });

  it.each(['Ada', '12', '-5', '-0.50', '+2348012345678', '08012345678', 'a=b', 'Mary-Jane', ''])(
    'leaves %j as it is', value => {
      expect(safeCell(value)).toBe(value);
    });

  it('protects every cell and keeps quotes inside their cell', () => {
    expect(toCsv(['name', 'note'], [['=1+1', 'say "hi", bye']]))
      .toBe('name,note\n"\'=1+1","say ""hi"", bye"');
  });
});
