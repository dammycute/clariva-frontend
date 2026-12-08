'use client';

import { useState } from 'react';

/**
 * A simple on-screen calculator for maths and science papers, like the one on the JAMB screen.
 * The sum is worked out by a small parser here, never by eval.
 */
export function evaluate(expr: string): number {
  const src = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/\s+/g, '');
  let i = 0;
  const peek = () => src[i];
  function number(): number {
    if (peek() === '(') { i++; const v = sum(); if (src[i++] !== ')') throw new Error('bracket'); return v; }
    if (peek() === '√') { i++; return Math.sqrt(factor()); }
    if (peek() === '-') { i++; return -factor(); }
    const start = i;
    while (i < src.length && /[0-9.]/.test(src[i])) i++;
    if (start === i) throw new Error('number');
    const v = Number(src.slice(start, i));
    if (Number.isNaN(v)) throw new Error('number');
    return v;
  }
  function factor(): number {
    let v = number();
    while (peek() === '²' || peek() === '%') { v = peek() === '²' ? v * v : v / 100; i++; }
    return v;
  }
  function product(): number {
    let v = factor();
    while (peek() === '*' || peek() === '/') { const op = src[i++]; const r = factor(); v = op === '*' ? v * r : v / r; }
    return v;
  }
  function sum(): number {
    let v = product();
    while (peek() === '+' || peek() === '-') { const op = src[i++]; const r = product(); v = op === '+' ? v + r : v - r; }
    return v;
  }
  const value = sum();
  if (i !== src.length || !Number.isFinite(value)) throw new Error('syntax');
  return Math.round(value * 1e10) / 1e10;
}

const KEYS = ['7', '8', '9', '÷', '√', '4', '5', '6', '×', '²', '1', '2', '3', '−', '(', '0', '.', '%', '+', ')'];

export function Calculator({ onClose }: { onClose: () => void }) {
  const [expr, setExpr] = useState('');
  const [shown, setShown] = useState('0');

  const press = (k: string) => { setExpr(e => e + k); setShown(s => (s === '0' || s === 'Error' ? k : s + k)); };
  const equals = () => {
    try { const v = String(evaluate(expr)); setExpr(v); setShown(v); } catch { setExpr(''); setShown('Error'); }
  };

  return (
    <div role="dialog" aria-label="Calculator" className="fixed bottom-4 right-4 z-40 w-64 bg-surface border border-line rounded shadow-lg p-3">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[13px] font-medium text-ink">Calculator</span>
        <button type="button" onClick={onClose} className="text-[13px] text-muted hover:text-ink cursor-pointer">Close</button>
      </div>
      <output aria-live="polite" className="block h-10 px-2 mb-2 rounded bg-surface-2 text-right text-lg font-mono text-ink leading-10 overflow-x-auto whitespace-nowrap">
        {shown}
      </output>
      <div className="grid grid-cols-5 gap-1.5">
        {KEYS.map(k => (
          <button key={k} type="button" onClick={() => press(k)}
            className="h-9 rounded border border-line text-sm text-ink hover:bg-surface-2 cursor-pointer">{k}</button>
        ))}
        <button type="button" onClick={() => { setExpr(''); setShown('0'); }}
          className="h-9 rounded border border-line text-sm text-danger hover:bg-surface-2 cursor-pointer">C</button>
        <button type="button" aria-label="Delete" onClick={() => { setExpr(e => e.slice(0, -1)); setShown(s => (s.length > 1 ? s.slice(0, -1) : '0')); }}
          className="h-9 rounded border border-line text-sm text-ink hover:bg-surface-2 cursor-pointer">⌫</button>
        <button type="button" onClick={equals}
          className="col-span-3 h-9 rounded bg-brand text-brand-ink text-sm font-medium cursor-pointer">=</button>
      </div>
    </div>
  );
}
