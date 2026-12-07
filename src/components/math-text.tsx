'use client';

import katex from 'katex';
import 'katex/dist/katex.min.css';
import { Fragment, useMemo } from 'react';

/**
 * Text with maths between $...$ (LaTeX), as the past questions are stored. Plain parts stay React text;
 * maths parts are drawn by KaTeX, which escapes what it is given and runs no commands that load anything.
 */
export function MathText({ text, className }: { text: string; className?: string }) {
  // `\$` is a plain dollar sign (money), in text and inside maths.
  const parts = useMemo(() => text.split(/((?<!\\)\$(?:\\\$|[^$])+?(?<!\\)\$)/g).filter(Boolean).map(part => {
    if (part.length > 2 && part.startsWith('$') && part.endsWith('$') && !part.endsWith('\\$')) {
      const tex = part.slice(1, -1);
      // Inline fractions are tiny on a phone; draw them full size.
      const sized = tex.includes('\\frac') ? `\\displaystyle ${tex}` : tex;
      return { html: katex.renderToString(sized, { throwOnError: false, output: 'html' }) };
    }
    return { text: part.replace(/\\\$/g, '$') };
  }), [text]);

  return (
    <span className={className} style={{ whiteSpace: 'pre-line' }}>
      {parts.map((p, i) => p.html !== undefined
        ? <span key={i} dangerouslySetInnerHTML={{ __html: p.html }} />
        : <Fragment key={i}>{p.text}</Fragment>)}
    </span>
  );
}
