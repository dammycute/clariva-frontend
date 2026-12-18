import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const me = vi.fn();
const emailSet = vi.fn();
const emailSendCode = vi.fn();

vi.mock('@/lib/api', () => {
  class ApiError extends Error {}
  return {
    ApiError,
    auth: {
      me: (...a: unknown[]) => me(...a), emailSet: (...a: unknown[]) => emailSet(...a),
      emailSendCode: (...a: unknown[]) => emailSendCode(...a), emailVerify: vi.fn(), phoneSendCode: vi.fn(), phoneVerify: vi.fn(),
    },
    // The exam-hub unlock codes card: this person holds none.
    api: { hubs: { myCodes: vi.fn().mockResolvedValue({ codes: [] }) } },
  };
});
vi.mock('next/link', () => ({ default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));

import AccountPage from '@/app/account/page';

const base = { id: 'u1', first_name: 'Ada', last_name: 'Obi', phone: '', phone_verified: false };

beforeEach(() => {
  me.mockReset(); emailSet.mockReset(); emailSendCode.mockReset();
  emailSet.mockResolvedValue({ email: '' });
});

describe('a student or parent and their optional email', () => {
  it('says the email is optional, and offers to add one when there is none', async () => {
    me.mockResolvedValue({ ...base, role: 'student', email: '', email_verified: false });
    render(<AccountPage />);
    expect(await screen.findByText('Email (optional)')).toBeInTheDocument();
    expect(screen.getByText(/do not need an email to sign in/)).toBeInTheDocument();
    expect(screen.getByLabelText('Your email')).toBeInTheDocument();
  });

  it('saves the typed address, then reloads the account', async () => {
    me.mockResolvedValue({ ...base, role: 'parent', email: '', email_verified: false });
    render(<AccountPage />);
    fireEvent.change(await screen.findByLabelText('Your email'), { target: { value: ' mum@example.com ' } });
    fireEvent.click(screen.getByText('Save email'));
    await waitFor(() => expect(emailSet).toHaveBeenCalledWith('mum@example.com'));
    await waitFor(() => expect(me).toHaveBeenCalledTimes(2));
  });

  it('shows the saved email as not confirmed, with ways to confirm, change or remove it', async () => {
    me.mockResolvedValue({ ...base, role: 'student', email: 'ada@example.com', email_verified: false });
    render(<AccountPage />);
    expect(await screen.findByText(/ada@example.com. It is not confirmed yet/)).toBeInTheDocument();
    expect(screen.getByText('Email me a code')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Remove email'));
    await waitFor(() => expect(emailSet).toHaveBeenCalledWith(''));
  });

  it('keeps the staff card as it was: no change box, and the email is used to sign in', async () => {
    me.mockResolvedValue({ ...base, role: 'teacher', email: 't@school.org', email_verified: false });
    render(<AccountPage />);
    expect(await screen.findByText(/Confirm t@school.org/)).toBeInTheDocument();
    expect(screen.queryByText('Change email')).toBeNull();
    expect(screen.queryByText('Email (optional)')).toBeNull();
  });
});
