// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ studentLogin: vi.fn() }));
vi.mock('next/link', () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
vi.mock('@/lib/api', () => ({ auth: { studentLogin: mocks.studentLogin } }));
vi.mock('@/components/auth-shell', () => ({
  AuthShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  FormError: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import { HubLogin } from '@/components/hub/hub-login';

describe('Student sign-in on the hub', () => {
  beforeEach(() => { mocks.studentLogin.mockReset(); mocks.studentLogin.mockReturnValue(new Promise(() => {})); });
  afterEach(cleanup);

  const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

  it('takes the admission number and the normal password, letters and all', async () => {
    render(<HubLogin />);
    type('Admission number', 'Q001');
    type(/^Password/, 'mango7river');
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await waitFor(() => expect(mocks.studentLogin).toHaveBeenCalledWith('Q001', 'mango7river'));
  });

  it('still takes a 6-digit PIN, and says where to get one', async () => {
    render(<HubLogin />);
    expect(screen.getByText(/forgot.*exam teacher.*PIN/i)).toBeTruthy();
    type('Admission number', 'Q001');
    type(/^Password/, '123456');
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await waitFor(() => expect(mocks.studentLogin).toHaveBeenCalledWith('Q001', '123456'));
  });

  it('waits for something long enough to be a PIN', () => {
    render(<HubLogin />);
    type('Admission number', 'Q001');
    type(/^Password/, '12345');
    expect((screen.getByRole('button', { name: 'Start' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
