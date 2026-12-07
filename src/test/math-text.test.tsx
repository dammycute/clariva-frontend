import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MathText } from '@/components/math-text';

vi.mock('katex/dist/katex.min.css', () => ({}));

describe('MathText', () => {
  it('shows \\$ as a plain dollar sign', () => {
    const { container } = render(<MathText text={'It costs \\$12 and \\$15.'} />);
    expect(container.textContent).toBe('It costs $12 and $15.');
    expect(container.querySelector('.katex')).toBeNull();
  });

  it('underlines, bolds and italicises only <u>, <b> and <i>', () => {
    const { container } = render(<MathText text={'sh<u>ea</u>th <b>most</b> <i>suitable</i> <script>x</script>'} />);
    expect(container.querySelector('.underline')?.textContent).toBe('ea');
    expect(container.querySelector('.font-semibold')?.textContent).toBe('most');
    expect(container.querySelector('.italic')?.textContent).toBe('suitable');
    expect(container.querySelector('script')).toBeNull();
    expect(container.textContent).toContain('<script>x</script>');
  });

  it('still draws maths', () => {
    const { container } = render(<MathText text={'Find $x^2$'} />);
    expect(container.querySelector('.katex')).not.toBeNull();
  });
});
