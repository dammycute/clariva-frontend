/** Phone codes, forgotten passwords, invitation links and unsubscribe: the pages around the new messages. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { auth, nav } = vi.hoisted(() => ({ nav: { search: '' }, auth: {
  getToken: vi.fn(() => null),
  getRole: vi.fn(() => null),
  me: vi.fn(),
  login: vi.fn(),
  studentLogin: vi.fn(),
  phoneLoginSend: vi.fn(),
  phoneLoginVerify: vi.fn(),
  resetRequest: vi.fn(),
  resetConfirm: vi.fn(),
  setPasswordCheck: vi.fn(),
  setPassword: vi.fn(),
  phoneSendCode: vi.fn(),
  phoneVerify: vi.fn(),
  emailSendCode: vi.fn(),
  emailVerify: vi.fn(),
  unsubscribe: vi.fn(),
} }));

vi.mock('@/lib/api', () => ({
  auth,
  ApiError: class ApiError extends Error {},
  request: vi.fn(),
  // The sign-in page asks which kind of account this address is; a plain address is not a centre.
  schoolsByDomain: vi.fn().mockResolvedValue({ found: false, subdomain: null, base_domain: '', school: null }),
  // The exam-hub unlock codes card on My account: this person holds none.
  api: { hubs: { myCodes: vi.fn().mockResolvedValue({ codes: [] }) } },
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(nav.search),
}));
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));

import { ApiError } from '@/lib/api';
import LoginPage from '@/app/(auth)/login/page';
import ForgotPasswordPage from '@/app/(auth)/forgot-password/page';
import SetPasswordPage from '@/app/(auth)/set-password/page';
import UnsubscribePage from '@/app/(auth)/unsubscribe/page';
import AccountPage from '@/app/account/page';

beforeEach(() => { nav.search = ''; Object.values(auth).forEach(f => f.mockReset?.()); auth.getToken.mockReturnValue(null); });
afterEach(() => cleanup());

describe('sign in with a phone code', () => {
  it('asks for the number, then the code, then signs in', async () => {
    auth.phoneLoginSend.mockResolvedValue({ detail: 'If that number is right, a code is on its way.' });
    auth.phoneLoginVerify.mockResolvedValue({ role: 'teacher' });
    render(<LoginPage />);
    fireEvent.click(screen.getByText('Sign in with a phone code'));
    fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '0803 123 4567' } });
    fireEvent.click(screen.getByText('Send me a code'));
    await waitFor(() => expect(auth.phoneLoginSend).toHaveBeenCalledWith('0803 123 4567'));
    fireEvent.change(await screen.findByLabelText('6-digit code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(auth.phoneLoginVerify).toHaveBeenCalledWith('0803 123 4567', '123456'));
  });

  it('keeps the sign-in button off until there are six digits and shows the server reason when it fails', async () => {
    auth.phoneLoginSend.mockResolvedValue({ detail: 'sent' });
    auth.phoneLoginVerify.mockRejectedValue(new Error('The number or the code is wrong, or the code has expired.'));
    render(<LoginPage />);
    fireEvent.click(screen.getByText('Sign in with a phone code'));
    fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '08031234567' } });
    fireEvent.click(screen.getByText('Send me a code'));
    const code = await screen.findByLabelText('6-digit code');
    fireEvent.change(code, { target: { value: '12ab34' } });
    expect((code as HTMLInputElement).value).toBe('1234');                      // letters are dropped
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeDisabled();
    fireEvent.change(code, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('wrong, or the code has expired');
  });

  it('offers the way back to a password and a forgot-password link', () => {
    render(<LoginPage />);
    expect(screen.getByText('Forgot your password?').closest('a')).toHaveAttribute('href', '/forgot-password');
    fireEvent.click(screen.getByText('Sign in with a phone code'));
    fireEvent.click(screen.getByText('Sign in with a password instead'));
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
  });
});

describe('forgot password', () => {
  it('sends a code, then saves the new password once the two match', async () => {
    auth.resetRequest.mockResolvedValue({ detail: 'If that email is right, a code is on its way.' });
    auth.resetConfirm.mockResolvedValue({ detail: 'saved' });
    render(<ForgotPasswordPage />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ada@school.com' } });
    fireEvent.click(screen.getByText('Send the code'));
    expect(await screen.findByText(/a code is on its way/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '654321' } });
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'Strong-pass-123' } });
    fireEvent.change(screen.getByLabelText('New password again'), { target: { value: 'different-pass-9' } });
    fireEvent.click(screen.getByText('Save new password'));
    expect(await screen.findByRole('alert')).toHaveTextContent('do not match');
    expect(auth.resetConfirm).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('New password again'), { target: { value: 'Strong-pass-123' } });
    fireEvent.click(screen.getByText('Save new password'));
    await waitFor(() => expect(auth.resetConfirm).toHaveBeenCalledWith('ada@school.com', '654321', 'Strong-pass-123'));
    expect(await screen.findByText(/Your password is saved/)).toBeInTheDocument();
  });

  it('refuses a number-only password before asking the server', async () => {
    auth.resetRequest.mockResolvedValue({ detail: 'ok' });
    render(<ForgotPasswordPage />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ada@school.com' } });
    fireEvent.click(screen.getByText('Send the code'));
    await screen.findByLabelText('6-digit code');
    fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '111111' } });
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: '12345678' } });
    fireEvent.click(screen.getByText('Save new password'));
    expect(await screen.findByRole('alert')).toHaveTextContent('cannot be only numbers');
    expect(auth.resetConfirm).not.toHaveBeenCalled();
  });
});

describe('set a password from an invitation link', () => {
  it('checks the link, greets the person, and saves their password', async () => {
    nav.search = 'token=abc123';
    auth.setPasswordCheck.mockResolvedValue({ valid: true, first_name: 'Ada', email: 'ada@school.com' });
    auth.setPassword.mockResolvedValue({ detail: 'saved', email: 'ada@school.com' });
    render(<SetPasswordPage />);
    expect(await screen.findByText(/Hello Ada/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Strong-pass-123' } });
    fireEvent.change(screen.getByLabelText('Password again'), { target: { value: 'Strong-pass-123' } });
    fireEvent.click(screen.getByText('Save password'));
    await waitFor(() => expect(auth.setPassword).toHaveBeenCalledWith('abc123', 'Strong-pass-123'));
    expect(await screen.findByText(/Sign in with ada@school.com/)).toBeInTheDocument();
  });

  it('says plainly when the link is used up, expired or missing', async () => {
    nav.search = 'token=old';
    auth.setPasswordCheck.mockRejectedValue(new ApiError('This link has been used or has expired. Ask for a new one.', 400));
    render(<SetPasswordPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('used or has expired');
    cleanup();
    nav.search = '';
    render(<SetPasswordPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('not complete');
    expect(auth.setPasswordCheck).toHaveBeenCalledTimes(1);
  });
});

describe('unsubscribe', () => {
  it('changes nothing until the button is pressed', async () => {
    nav.search = 'token=tok';
    auth.unsubscribe.mockResolvedValue({});
    render(<UnsubscribePage />);
    expect(auth.unsubscribe).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Stop these emails' }));
    await waitFor(() => expect(auth.unsubscribe).toHaveBeenCalledWith('tok'));
    expect(await screen.findByText(/Done/)).toBeInTheDocument();
  });

  it('shows no button when the link has no token', () => {
    render(<UnsubscribePage />);
    expect(screen.queryByRole('button', { name: 'Stop these emails' })).toBeNull();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
});

describe('my account', () => {
  const staff = { role: 'teacher', first_name: 'Ada', last_name: 'Obi', email: 'ada@school.com', phone: '', phone_verified: false, email_verified: false };

  it('confirms a phone number with a code', async () => {
    auth.me.mockResolvedValue(staff);
    auth.phoneSendCode.mockResolvedValue({ detail: 'A code is on its way to 0803 *** 4567.' });
    auth.phoneVerify.mockResolvedValue({ verified: true, phone: '0803 *** 4567' });
    render(<AccountPage />);
    fireEvent.change(await screen.findByLabelText('Mobile number'), { target: { value: '08031234567' } });
    fireEvent.click(screen.getByText('Send me a code'));
    await waitFor(() => expect(auth.phoneSendCode).toHaveBeenCalledWith('08031234567'));
    fireEvent.change(await screen.findByLabelText('6-digit code'), { target: { value: '112233' } });
    fireEvent.click(screen.getByText('Confirm number'));
    await waitFor(() => expect(auth.phoneVerify).toHaveBeenCalledWith('08031234567', '112233'));
  });

  it('shows a confirmed number and email as confirmed', async () => {
    auth.me.mockResolvedValue({ ...staff, phone: '08031234567', phone_verified: true, email_verified: true });
    render(<AccountPage />);
    expect(await screen.findByText(/is confirmed. You can sign in with a phone code/)).toBeInTheDocument();
    expect(screen.getByText(/Your email ada@school.com is confirmed/)).toBeInTheDocument();
  });

  it('offers a student with no email a way to add one, not a code to confirm one they do not have', async () => {
    auth.me.mockResolvedValue({ ...staff, role: 'student', email: '' });
    render(<AccountPage />);
    await screen.findByText('My account');
    expect(screen.queryByText('Email me a code')).toBeNull();
    expect(screen.getByLabelText('Your email')).toBeInTheDocument();
  });

  it('says so, and does not hang, when the account cannot be loaded', async () => {
    auth.me.mockRejectedValue(new Error('x'));
    render(<AccountPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('could not load');
  });
});

describe('public pages', () => {
  it.each(['/forgot-password', '/set-password', '/unsubscribe'])('lets a signed-out person open %s', async path => {
    const { NextRequest } = await import('next/server');
    const { middleware } = await import('@/middleware');
    const res = await middleware(new NextRequest(`http://localhost${path}`));
    expect(res.headers.get('location')).toBeNull();
  });

  it('still keeps the account page for signed-in people', async () => {
    const { NextRequest } = await import('next/server');
    const { middleware } = await import('@/middleware');
    const res = await middleware(new NextRequest('http://localhost/account'));
    expect(res.headers.get('location')).toContain('/login?redirect=%2Faccount');
  });
});
