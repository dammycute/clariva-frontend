// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ImportCheckDialog } from '@/app/dashboard/teachers/import-check';

const ready = [{ name: 'Ada Obi', email: 'ada@x.test', role: 'Teacher' }];

describe('staff file check', () => {
  afterEach(cleanup);

  it('offers to add staff only when the whole file is good', () => {
    const confirm = vi.fn();
    render(<ImportCheckDialog check={{ csv: '', ready, errors: [], warnings: [] }}
      busy={false} onConfirm={confirm} onClose={() => {}} />);
    fireEvent.click(screen.getByText('Add 1 staff'));
    expect(confirm).toHaveBeenCalledTimes(1);
  });

  it('shows every problem and offers no way to add half a file', () => {
    render(<ImportCheckDialog check={{ csv: '', ready, errors: ['Row 3: email is required'], warnings: [] }}
      busy={false} onConfirm={() => {}} onClose={() => {}} />);
    expect(screen.getByText('Row 3: email is required')).toBeTruthy();
    expect(screen.queryByText('Add 1 staff')).toBeNull();
  });
});
