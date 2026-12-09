'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { auth, schoolsByDomain } from '@/lib/api';
import { AuthShell, FormError } from '@/components/auth-shell';
import { Button } from '@/components/ui/button';
import { TextField, PasswordField } from '@/components/ui/text-field';
import { safeRedirect } from '@/lib/safe-redirect';

type Role = 'staff' | 'student' | 'parent';

const TABS: { role: Role; label: string }[] = [
  { role: 'staff', label: 'Staff' },
  { role: 'student', label: 'Student' },
  { role: 'parent', label: 'Parent or guardian' },
];

export default function LoginPage() {
  const router = useRouter();

  // auto-redirect if already logged in
  useEffect(() => {
    if (!auth.getToken()) return;
    // Coming back from another site (Paystack), the SameSite=Strict cookie is not sent, so the
    // middleware lands a signed-in person here. A same-site load sends it: go where they asked.
    const wanted = safeRedirect(new URLSearchParams(window.location.search).get('redirect'));
    if (wanted) { window.location.replace(wanted); return; }
    const storedRole = auth.getRole();
    if (storedRole === 'teacher') { router.push('/teacher'); return; }
    if (storedRole === 'principal') { router.push('/principal'); return; }
    if (storedRole === 'bursary') { router.push('/bursary'); return; }
    if (storedRole === 'student') { router.push('/student'); return; }
    if (storedRole === 'parent' || storedRole === 'guardian') { router.push('/guardian/dashboard'); return; }
    if (storedRole === 'super_admin') { router.push('/admin'); return; }
    if (storedRole) { router.push('/dashboard'); return; }
    // fallback: verify via API
    auth.me().then(user => {
      if (user.role === 'teacher') router.push('/teacher');
      else if (user.role === 'principal') router.push('/principal');
      else if (user.role === 'bursary') router.push('/bursary');
      else if (user.role === 'student') router.push('/student');
      else if (user.role === 'parent' || user.role === 'guardian') router.push('/guardian/dashboard');
      else if (user.role === 'super_admin') router.push('/admin');
      else router.push('/dashboard');
    }).catch(() => {});
  }, [router]);

  const [selectedRole, setSelectedRole] = useState<Role>('staff');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // sent back here because the account was opened on another device
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('reason') === 'session_replaced') {
      setNotice('You were signed out because your account was opened on another device. If that was not you, tell your school.');
    }
  }, []);

  // staff fields
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const staffEmailRef = useRef<HTMLInputElement>(null);
  const staffPassRef = useRef<HTMLInputElement>(null);

  // student fields
  const [studentId, setStudentId] = useState('');
  const [studentPassword, setStudentPassword] = useState('');
  const studentIdRef = useRef<HTMLInputElement>(null);
  const studentPassRef = useRef<HTMLInputElement>(null);

  // parent fields
  const [parentAdm, setParentAdm] = useState('');
  const [parentPassword, setParentPassword] = useState('');
  const parentAdmRef = useRef<HTMLInputElement>(null);
  const parentPassRef = useRef<HTMLInputElement>(null);

  // helpers
  const resetAll = () => {
    setError('');
    setLoading(false);
    setStaffEmail(''); setStaffPassword('');
    setStudentId(''); setStudentPassword('');
    setParentAdm(''); setParentPassword('');
  };

  const selectRole = (r: Role) => {
    if (r === selectedRole) return;
    resetAll();
    setSelectedRole(r);
    setTimeout(() => {
      if (r === 'staff') staffEmailRef.current?.focus();
      else if (r === 'student') studentIdRef.current?.focus();
      else if (r === 'parent') parentAdmRef.current?.focus();
    }, 50);
  };

  // On a school's own address the middleware drops this cookie, so sign-in is
  // already aimed at that school and nobody has to type a school code.
  const [school, setSchool] = useState('');
  const [schoolKnown, setSchoolKnown] = useState(false);
  // A centre's address gets centre words and no parent tab (centres have no parent logins).
  const [centre, setCentre] = useState(false);
  useEffect(() => {
    schoolsByDomain(window.location.host).then(r => setCentre(!!r.school?.is_centre)).catch(() => {});
  }, []);
  const tabs = centre ? TABS.filter(t => t.role !== 'parent') : TABS;
  const who = centre ? 'centre' : 'school';
  useEffect(() => {
    const match = document.cookie.match(/(?:^|;\s*)school_subdomain=([^;]*)/);
    if (match) { setSchool(decodeURIComponent(match[1])); setSchoolKnown(true); }
  }, []);

  // Two schools can use the same admission number, so a number needs the school's code. On the
  // school's own address the code is already known; elsewhere a box asks for it (on the slip).
  const schoolBox = (id: string) => schoolKnown ? null : (
    <TextField id={id} label="School code" value={school} onChange={e => setSchool(e.target.value.trim())}
      placeholder="e.g. queens-college" autoComplete="off" autoCapitalize="none" />
  );

  // Where staff land after any kind of sign-in. The middleware sends anyone who asked for the wrong
  // portal to their own home page.
  const goHome = (role?: string) => {
    const wanted = safeRedirect(new URLSearchParams(window.location.search).get('redirect'));
    if (wanted) { window.location.href = wanted; return; }
    if (role === 'teacher') { window.location.href = '/teacher'; return; }
    if (role === 'principal') { window.location.href = '/principal'; return; }
    if (role === 'bursary') { window.location.href = '/bursary'; return; }
    if (role === 'parent' || role === 'guardian') { window.location.href = '/guardian/dashboard'; return; }
    if (role === 'super_admin') { window.location.href = '/admin'; return; }
    window.location.href = '/dashboard';
  };

  // staff sign-in with a code sent to a confirmed phone
  const [staffMode, setStaffMode] = useState<'password' | 'phone'>('password');
  const [phone, setPhone] = useState('');
  const [phoneCode, setPhoneCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [phoneNote, setPhoneNote] = useState('');

  const sendPhoneCode = async () => {
    if (!phone.trim()) return;
    setLoading(true); setError('');
    try {
      const res = await auth.phoneLoginSend(phone.trim());
      setPhoneNote(res.detail);
      setCodeSent(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'We could not send the code. Try again.');
    } finally { setLoading(false); }
  };

  const handlePhoneLogin = async () => {
    if (!phone.trim() || phoneCode.length !== 6) return;
    setLoading(true); setError('');
    try {
      const data = await auth.phoneLoginVerify(phone.trim(), phoneCode);
      goHome(data.role);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'The number or the code is wrong.');
    } finally { setLoading(false); }
  };

  // ---- auth handlers ----
  const handleStaffLogin = useCallback(async () => {
    const email = staffEmailRef.current?.value;
    const pass = staffPassRef.current?.value;
    if (!email || !pass) return;
    setLoading(true); setError('');
    try {
      const data = await auth.login(email, pass, school || undefined);
      goHome(data.role);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Invalid credentials');
    }
    finally { setLoading(false); }
  }, [school]);

  const handleStudentLogin = useCallback(async () => {
    const sid = studentIdRef.current?.value;
    const pass = studentPassRef.current?.value;
    if (!sid || !pass) return;
    setLoading(true); setError('');
    try {
      await auth.studentLogin(sid, pass, school || undefined);
      const wanted = safeRedirect(new URLSearchParams(window.location.search).get('redirect'));
      window.location.href = wanted || '/student';
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Invalid credentials');
    }
    finally { setLoading(false); }
  }, [school]);

  const handleParentLogin = useCallback(async () => {
    const adm = parentAdmRef.current?.value.trim();
    const pass = parentPassRef.current?.value;
    if (!adm || !pass) return;
    setLoading(true); setError('');
    try {
      await auth.login(adm, pass, school || undefined);
      const wanted = safeRedirect(new URLSearchParams(window.location.search).get('redirect'));
      window.location.href = wanted || '/guardian/dashboard';
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Invalid credentials');
    }
    finally { setLoading(false); }
  }, [school]);

  const handleKeyDown = (fn: () => void) => (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') fn();
  };

  // ---- form renderers ----
  const renderPhoneForm = () => (
    <div className="space-y-4">
      <TextField id="staff-phone" label="Mobile number" type="tel" autoComplete="tel" inputMode="tel"
        value={phone} onChange={e => { setPhone(e.target.value); setCodeSent(false); setPhoneCode(''); }}
        placeholder="0803 123 4567" hint="Use the number you confirmed in My account." />
      {!codeSent ? (
        <Button onClick={sendPhoneCode} disabled={loading || !phone.trim()} className="w-full">
          {loading ? 'Sending…' : 'Send me a code'}
        </Button>
      ) : (
        <>
          {phoneNote && <p role="status" className="text-[13px] text-muted">{phoneNote}</p>}
          <TextField id="staff-phone-code" label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
            value={phoneCode} onChange={e => setPhoneCode(e.target.value.replace(/\D/g, ''))}
            onKeyDown={handleKeyDown(handlePhoneLogin)} />
          <Button onClick={handlePhoneLogin} disabled={loading || phoneCode.length !== 6} className="w-full">
            {loading ? 'Signing in…' : 'Sign in'}
          </Button>
          <button type="button" onClick={sendPhoneCode} disabled={loading}
            className="text-[13px] text-muted underline underline-offset-2 hover:text-ink cursor-pointer">Send a new code</button>
        </>
      )}
      <p className="text-[13px] text-muted">
        <button type="button" onClick={() => { setStaffMode('password'); setError(''); }}
          className="underline underline-offset-2 hover:text-ink cursor-pointer">Sign in with a password instead</button>
      </p>
    </div>
  );

  const renderStaffForm = () => staffMode === 'phone' ? renderPhoneForm() : (
    <div className="space-y-4">
      <TextField ref={staffEmailRef} id="staff-email" label="Email" type="email" autoComplete="username"
        value={staffEmail} onChange={e => setStaffEmail(e.target.value)}
        onKeyDown={handleKeyDown(handleStaffLogin)} placeholder={centre ? "you@yourcentre.com" : "admin@school.com"} />
      <PasswordField ref={staffPassRef} id="staff-password" label="Password" autoComplete="current-password"
        value={staffPassword} onChange={e => setStaffPassword(e.target.value)}
        onKeyDown={handleKeyDown(handleStaffLogin)} />
      <Button onClick={handleStaffLogin} disabled={loading || !staffEmail || !staffPassword} className="w-full">
        {loading ? 'Signing in…' : 'Sign in'}
      </Button>
      <p className="text-[13px] text-muted flex flex-wrap gap-x-4 gap-y-1">
        <Link href="/forgot-password" className="underline underline-offset-2 hover:text-ink">Forgot your password?</Link>
        <button type="button" onClick={() => { setStaffMode('phone'); setError(''); }}
          className="underline underline-offset-2 hover:text-ink cursor-pointer">Sign in with a phone code</button>
      </p>
    </div>
  );

  const renderStudentForm = () => (
    <div className="space-y-4">
      <TextField ref={studentIdRef} id="student-id" label={centre ? "Student ID" : "Admission number"} autoComplete="username"
        value={studentId} onChange={e => setStudentId(e.target.value)}
        onKeyDown={handleKeyDown(handleStudentLogin)} placeholder={centre ? "e.g. C-001" : "e.g. QC/2026/00201"} />
      {schoolBox('student-school')}
      <PasswordField ref={studentPassRef} id="student-password" label="Password" autoComplete="current-password"
        value={studentPassword} onChange={e => setStudentPassword(e.target.value)}
        onKeyDown={handleKeyDown(handleStudentLogin)} />
      <Button onClick={handleStudentLogin} disabled={loading || !studentId || !studentPassword} className="w-full">
        {loading ? 'Signing in…' : 'Sign in'}
      </Button>
      <p className="text-[13px] text-muted">No login details? Ask your {who} administrator. Your {who} code is on your sign-in slip.</p>
    </div>
  );

  const renderParentForm = () => (
    <div className="space-y-4">
      <TextField ref={parentAdmRef} id="parent-adm" label="Child's admission number" autoComplete="username"
        value={parentAdm} onChange={e => setParentAdm(e.target.value)}
        onKeyDown={handleKeyDown(handleParentLogin)} placeholder="e.g. QC/2026/00201" />
      {schoolBox('parent-school')}
      <PasswordField ref={parentPassRef} id="parent-password" label="Parent password" autoComplete="current-password"
        value={parentPassword} onChange={e => setParentPassword(e.target.value)}
        onKeyDown={handleKeyDown(handleParentLogin)} />
      <Button onClick={handleParentLogin} disabled={loading || !parentAdm.trim() || !parentPassword} className="w-full">
        {loading ? 'Signing in…' : 'Sign in'}
      </Button>
      <p className="text-[13px] text-muted">The school gives you the parent password. It is not the student&apos;s password.</p>
    </div>
  );

  return (
    <AuthShell
      variant={centre ? 'centre' : 'school'}
      sideLink={centre ? { href: '/register/centre', label: 'Set up your centre' } : { href: '/register/school', label: 'Set up your school' }}
      aside={centre ? (
        <p className="text-lg leading-relaxed text-white/85 max-w-[300px] text-pretty">
          Past questions, mock exams and live classes for your centre.
        </p>
      ) : undefined}
    >
      <h1 className="text-2xl font-semibold text-ink tracking-tight">Sign in</h1>
      <p className="text-sm text-muted mt-1 mb-6">Choose how you sign in.</p>

      <div role="tablist" aria-label="Sign-in type" className="flex gap-5 border-b border-line mb-6">
        {tabs.map(({ role, label }) => {
          const active = selectedRole === role;
          return (
            <button
              key={role}
              role="tab"
              id={`tab-${role}`}
              aria-selected={active}
              aria-controls="login-panel"
              onClick={() => selectRole(role)}
              className={`pb-2.5 -mb-px text-sm border-b-2 cursor-pointer transition-colors ${
                active ? 'border-brand text-ink font-semibold' : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div id="login-panel" role="tabpanel" aria-labelledby={`tab-${selectedRole}`}>
        {selectedRole === 'staff' && renderStaffForm()}
        {selectedRole === 'student' && renderStudentForm()}
        {selectedRole === 'parent' && renderParentForm()}
        {notice && !error && <div className="mt-4"><FormError>{notice}</FormError></div>}
        {error && <div className="mt-4"><FormError>{error}</FormError></div>}
      </div>

      <p className="text-[13px] text-muted mt-8">
        Need help? Ask your {who} administrator.{' '}
        <Link href={centre ? '/register/centre' : '/register/school'} className="lg:hidden underline underline-offset-2 hover:text-ink">Set up your {who}</Link>
      </p>
    </AuthShell>
  );
}
