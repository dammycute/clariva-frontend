import { describe, it, expect, vi } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { useState } from 'react';
import { Modal } from '@/components/ui/modal';

function Form() {
  const [error, setError] = useState('');
  return (
    <Modal title="A long form" onClose={() => {}}>
      <div style={{ height: 3000 }}>
        <button onClick={() => setError('Something is wrong with row 4.')}>Save</button>
        {error && <p role="alert">{error}</p>}
      </div>
    </Modal>
  );
}

describe('an error inside a dialog', () => {
  it('is scrolled into view when it appears, so nobody has to scroll up to find it', async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    render(<Form />);
    await act(async () => { screen.getByText('Save').click(); });
    expect(screen.getByRole('alert')).toHaveTextContent('row 4');
    expect(scroll).toHaveBeenCalledTimes(1);
    await act(async () => { screen.getByText('Save').click(); });      // the same message again: no jumping about
    expect(scroll).toHaveBeenCalledTimes(1);
  });
});
