'use client';

import katex from 'katex';
import 'katex/dist/katex.min.css';
import { useMemo } from 'react';

type Style = { u: boolean; b: boolean; i: boolean };
type Part = { text?: string; html?: string; style: Style };

const TAG = /(<\/?[ubi]>)/;

/**
 * Text as the past questions are stored:
 * - maths between $...$ (LaTeX), drawn by KaTeX, which escapes what it is given and loads nothing;
 * - `\$` for a plain dollar sign (money);
 * - <u>, <b> and <i> for underline, bold and italic (English sound and stress questions).
 * Only those three tags are understood; they become React elements, so no HTML from the data is ever injected.
 */
export function MathText({ text, className }: { text: string; className?: string }) {
  const parts = useMemo(() => {
    const out: Part[] = [];
    let style: Style = { u: false, b: false, i: false };
    for (const piece of text.split(/((?<!\\)\$(?:\\\$|[^$])+?(?<!\\)\$)/g).filter(Boolean)) {
      if (piece.length > 2 && piece.startsWith('$') && piece.endsWith('$') && !piece.endsWith('\\$')) {
        const tex = piece.slice(1, -1);
        // Inline fractions are tiny on a phone; draw them full size.
        const sized = tex.includes('\\frac') ? `\\displaystyle ${tex}` : tex;
        out.push({ html: katex.renderToString(sized, { throwOnError: false, output: 'html' }), style });
        continue;
      }
      for (const bit of piece.split(TAG).filter(Boolean)) {
        const tag = TAG.test(bit) ? bit.match(/^<(\/?)([ubi])>$/) : null;
        if (tag) {
          style = { ...style, [tag[2]]: tag[1] !== '/' };
        } else {
          out.push({ text: bit.replace(/\\\$/g, '$'), style });
        }
      }
    }
    return out;
  }, [text]);

  return (
    <span className={className} style={{ whiteSpace: 'pre-line' }}>
      {parts.map((p, i) => {
        const cls = [p.style.u && 'underline underline-offset-2', p.style.b && 'font-semibold', p.style.i && 'italic']
          .filter(Boolean).join(' ') || undefined;
        return p.html !== undefined
          ? <span key={i} className={cls} dangerouslySetInnerHTML={{ __html: p.html }} />
          : <span key={i} className={cls}>{p.text}</span>;
      })}
    </span>
  );
}
