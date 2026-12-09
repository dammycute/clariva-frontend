'use client';

import { useState, useEffect, useMemo, useRef, useId } from 'react';
import { guessSessionAndTerm, sessionChoices } from '@/lib/session-guess';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { auth, api } from '@/lib/api';
import { passwordProblem } from '@/lib/password';
import {
  billing, blocksForStudents, centrePlanFor, naira, placesForBlocks, priceForStudents, rememberPaymentError,
  type BillingStatus,
} from '@/lib/billing';
import { useStartPayment } from '@/lib/use-start-payment';
import { Pencil } from 'lucide-react';
import { AuthShell, FormError } from '@/components/auth-shell';
import { Button } from '@/components/ui/button';
import { TextField, PasswordField } from '@/components/ui/text-field';
import { cn } from '@/lib/utils';

// 'Tutorial centre' must match TUTORIAL_CENTRE in backend/apps/schools/centres.py.
const SCHOOL_TYPES = ['Secondary (JSS & SSS)', 'Primary', 'Nursery', 'Mixed (Primary & Secondary)', 'Tutorial centre'] as const;
const TUTORIAL_CENTRE = 'Tutorial centre';

function calcStrength(pw: string): { label: string; color: string; pct: number } {
  if (!pw) return { label: '', color: '', pct: 0 };
  let score = 0;
  if (pw.length >= 8) score += 25;
  if (pw.length >= 10) score += 15;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 20;
  if (/\d/.test(pw)) score += 20;
  if (/[^a-zA-Z0-9]/.test(pw)) score += 20;
  if (score < 30) return { label: 'Weak', color: 'bg-danger', pct: 25 };
  if (score < 60) return { label: 'Fair', color: 'bg-warning', pct: 55 };
  return { label: 'Strong', color: 'bg-success', pct: 100 };
}

/** Searchable single-select used for state and LGA. */
function SearchSelect({
  label, value, options, placeholder, disabled, error, onSelect,
}: {
  label: string;
  value: string;
  options: { id: number; name: string }[];
  placeholder: string;
  disabled?: boolean;
  error?: string;
  onSelect: (name: string) => void;
}) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filtered = useMemo(
    () => options.filter(o => o.name.toLowerCase().includes(query.toLowerCase())),
    [options, query],
  );

  return (
    <div ref={wrapRef} className="relative" onKeyDown={e => { if (e.key === 'Escape') setOpen(false); }}>
      <span id={`${uid}-label`} className="block text-sm font-medium text-ink mb-1.5">{label}</span>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${uid}-label`}
        onClick={() => setOpen(o => !o)}
        className={cn(
          'w-full h-11 px-3 rounded border bg-surface text-sm text-left cursor-pointer transition-colors',
          'focus:border-brand focus:ring-1 focus:ring-brand outline-none disabled:bg-surface-2 disabled:cursor-not-allowed',
          error ? 'border-danger' : 'border-line',
          value ? 'text-ink' : 'text-muted/70',
        )}
      >
        {value || placeholder}
      </button>
      {open && (
        <div className="absolute z-20 top-full mt-1 left-0 right-0 bg-surface border border-line rounded shadow-md p-1.5">
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={`Search ${label.toLowerCase()}`}
            aria-label={`Search ${label.toLowerCase()}`}
            autoFocus
            className="w-full h-9 px-2.5 rounded border border-line bg-surface text-sm text-ink outline-none focus:border-brand mb-1"
          />
          <ul role="listbox" aria-labelledby={`${uid}-label`} className="max-h-52 overflow-y-auto">
            {filtered.length === 0 && <li className="px-2.5 py-2 text-sm text-muted">No match.</li>}
            {filtered.map(o => (
              <li key={o.id} role="option" aria-selected={value === o.name}>
                <button
                  type="button"
                  onClick={() => { onSelect(o.name); setOpen(false); setQuery(''); }}
                  className={cn(
                    'w-full text-left px-2.5 py-2 rounded text-sm cursor-pointer hover:bg-surface-2',
                    value === o.name ? 'bg-brand-soft text-brand font-medium' : 'text-ink',
                  )}
                >
                  {o.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {error && <p className="text-[13px] text-danger mt-1.5">{error}</p>}
    </div>
  );
}

export function OnboardForm({ kind }: { kind: 'school' | 'centre' }) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    schoolName: '', address: '', lga: '', state: '', schoolType: '',
    proprietorName: '', proprietorPhone: '', proprietorEmail: '',
    subdomain: '', students: '',
    // The session and term the school is in today. Payment looks up the term dates from these.
    session: guessSessionAndTerm().session, term: guessSessionAndTerm().term as string,
  });
  // The register page decides the kind: a centre's type is fixed and the words say "centre".
  const fromCentres = kind === 'centre';
  useEffect(() => {
    if (fromCentres) setForm(prev => ({ ...prev, schoolType: TUTORIAL_CENTRE }));
  }, [fromCentres]);
  const centre = form.schoolType === TUTORIAL_CENTRE;
  const stepTitles = [centre ? 'Centre details' : 'School details', 'Administrator', 'Password'];
  const [states, setStates] = useState<{ id: number; name: string }[]>([]);
  const [lgas, setLgas] = useState<{ id: number; name: string }[]>([]);

  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [subdomainEdit, setSubdomainEdit] = useState(false);
  const [subdomainManual, setSubdomainManual] = useState('');

  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState<{ portalUrl: string } | null>(null);

  // Paying for the first term happens here, not on a second screen.
  const { busy: paying, start: startPay } = useStartPayment();
  const [billingStatus, setBillingStatus] = useState<BillingStatus | null>(null);

  useEffect(() => {
    if (!success) return;
    billing.status().then(setBillingStatus).catch(() => undefined);
  }, [success]);

  // load states on mount
  useEffect(() => {
    api.locations.states.list().then(d => setStates(d as { id: number; name: string }[])).catch(() => {});
  }, []);

  // load LGAs when state changes
  useEffect(() => {
    if (!form.state) { setLgas([]); return; }
    const stateId = states.find(s => s.name === form.state)?.id;
    if (stateId) api.locations.lgas.list({ state: String(stateId) }).then(d => setLgas(d as { id: number; name: string }[])).catch(() => {});
  }, [form.state, states]);

  const update = (field: string, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
    setFieldErrors(prev => { const n = { ...prev }; delete n[field]; return n; });
    if (field === 'schoolName' && !subdomainManual) {
      const slug = value.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 30);
      setForm(prev => ({ ...prev, schoolName: value, subdomain: slug }));
    }
  };

  const setField = (field: string, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
    setFieldErrors(prev => { const n = { ...prev }; delete n[field]; return n; });
  };

  // validation
  const validateStep1 = () => {
    const errs: Record<string, string> = {};
    if (!form.schoolName.trim()) errs.schoolName = centre ? 'Enter the centre name.' : 'Enter the school name.';
    if (!form.subdomain.trim()) errs.subdomain = 'Enter a portal address.';
    if (!form.schoolType) errs.schoolType = 'Choose a school type.';
    if (!form.state) errs.state = 'Choose a state.';
    if (!form.lga) errs.lga = 'Choose an LGA.';
    if (!form.students || Number(form.students) < 1) errs.students = 'Enter how many students you have.';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const validateStep2 = () => {
    const errs: Record<string, string> = {};
    if (!form.proprietorName.trim()) errs.proprietorName = 'Enter your full name.';
    if (!form.proprietorPhone.trim()) errs.proprietorPhone = 'Enter a phone number.';
    else if (!/^0\d{10}$/.test(form.proprietorPhone.replace(/\s/g, ''))) errs.proprietorPhone = 'Use an 11-digit Nigerian number, for example 08012345678.';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const validateStep3 = () => {
    const errs: Record<string, string> = {};
    const problem = passwordProblem(password);
    if (problem) errs.password = problem;
    if (password !== confirmPw) errs.confirmPw = 'The two passwords do not match.';
    if (!agreeTerms) errs.terms = 'You need to accept the terms to continue.';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleContinue1 = () => { if (validateStep1()) setStep(2); };
  const handleContinue2 = () => { if (validateStep2()) setStep(3); };

  const handleSubmit = async () => {
    if (!validateStep3()) return;
    setLoading(true);

    try {
      const email = form.proprietorEmail || `admin@${form.subdomain}.clarriva.com`;

      await auth.onboard({
        email,
        password,
        first_name: form.proprietorName.split(' ')[0] || 'Admin',
        last_name: form.proprietorName.split(' ').slice(1).join(' ') || '',
        phone: form.proprietorPhone,
        school_name: form.schoolName,
        school_subdomain: form.subdomain,
        school_type: form.schoolType || '',
        school_address: form.address || '',
        school_state: form.state || '',
        school_lga: form.lga || '',
        school_students: Number(form.students),
        school_session: form.session,
        school_term: form.term,
      });

      setSuccess({ portalUrl: `https://${form.subdomain}.clarriva.com` });
      // The last sign-up step is the payment screen (it has "Skip for now").
      router.replace('/dashboard/pay');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Something went wrong';
      const passwordRefused = (err as { fields?: Record<string, string[]> }).fields?.password;
      if (passwordRefused) {
        // The server's own words, beside the box: it also refuses common passwords.
        setFieldErrors(prev => ({ ...prev, password: passwordRefused.join(' ') }));
      } else if (msg.toLowerCase().includes('subdomain') || msg.toLowerCase().includes('taken')) {
        setFieldErrors(prev => ({ ...prev, subdomain: 'That address is taken. Try another.' }));
        setStep(1);
      } else if (msg.toLowerCase().includes('email') && msg.toLowerCase().includes('exists')) {
        setFieldErrors(prev => ({ ...prev, proprietorEmail: 'An account with this email already exists.' }));
        setStep(2);
      } else {
        setFieldErrors(prev => ({ ...prev, _general: msg }));
      }
    }
    finally { setLoading(false); }
  };

  /** Pay the first term, or let Billing say why it cannot be paid for yet. */
  const payForTerm = async () => {
    if (!billingStatus || !billingStatus.enforce || !billingStatus.can_pay) {
      router.push('/dashboard/billing');
      return;
    }
    const result = await startPay(billingStatus.state === 'pending' ? 'new' : 'renewal');
    if (result && !result.ok) {
      rememberPaymentError(result.message);
      router.push('/dashboard/billing');
    }
  };

  const portalUrl = `https://${form.subdomain || (centre ? 'your-centre' : 'your-school')}.clarriva.com`;

  const quotedStudents = Number(form.students) || 0;
  const quotedBlocks = blocksForStudents(quotedStudents);
  const centrePlan = centrePlanFor(quotedStudents);
  const quoteHint = centre
    ? (quotedStudents > 400
        ? 'A centre of this size needs a custom plan. We will contact you.'
        : centrePlan ? `${centrePlan.name} plan · up to ${centrePlan.students} students · ${naira(centrePlan.price)} per month` : 'This sets your monthly plan.')
    : quotedStudents > 0
      ? `${quotedBlocks} ${quotedBlocks === 1 ? 'block' : 'blocks'} · covers ${placesForBlocks(quotedBlocks)} students · ${naira(priceForStudents(quotedStudents))} per term`
      : 'This sets the price for your first term.';

  // success screen
  if (success) {
    return (
      <AuthShell variant={kind} sideLink={{ href: '/', label: 'Back to sign in' }}>
        <h1 className="text-2xl font-semibold text-ink tracking-tight text-balance">{centre ? 'Your centre portal is ready' : 'Your school portal is ready'}</h1>
        <p className="text-sm text-muted mt-1 mb-6">
          {centre ? 'Pay for the first month to open it.' : 'Pay for this term to open it.'} Your portal address is:
        </p>
        <p className="font-mono text-sm text-ink break-all border-y border-line py-3 mb-6">{success.portalUrl}</p>
        <div className="space-y-3">
          <Button onClick={payForTerm} disabled={paying} className="w-full">
            {paying ? 'Opening Paystack…' : centre ? 'Pay for the first month' : 'Pay for this term'}
          </Button>
          <Button
            variant="secondary"
            onClick={() => { navigator.clipboard.writeText(success.portalUrl); toast.success('Address copied.'); }}
            className="w-full"
          >
            Copy portal address
          </Button>
        </div>
      </AuthShell>
    );
  }

  const preview: [string, string][] = [
    [centre ? 'Centre' : 'School', form.schoolName],
    ['Location', form.lga && form.state ? `${form.lga}, ${form.state}` : ''],
    ...(centre ? [] : [['Type', form.schoolType] as [string, string]]),
    ['Administrator', form.proprietorName],
  ];

  const aside = (
    <div>
      <p className="text-sm text-white/60">{centre ? 'Your centre portal will be at' : 'Your school portal will be at'}</p>
      <p className="font-mono text-sm text-white mt-1 break-all">{portalUrl}</p>
      <dl className="mt-8 space-y-4">
        {preview.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[13px] text-white/60">{label}</dt>
            <dd className="text-sm text-white mt-0.5">{value || <span className="text-white/40">Not set yet</span>}</dd>
          </div>
        ))}
      </dl>
    </div>
  );

  return (
    <AuthShell variant={kind} aside={aside} sideLink={{ href: '/login', label: 'Already have an account? Sign in' }} width="max-w-[460px]">
      <p className="text-[13px] font-medium text-brand mb-1">{centre ? 'For tutorial centres' : 'For schools'}</p>
      <h1 className="text-2xl font-semibold text-ink tracking-tight">{centre ? 'Set up your centre' : 'Set up your school'}</h1>

      {/* progress: three segments, current step named */}
      <div className="mt-4 mb-6" role="group" aria-label={`Step ${step} of 3: ${stepTitles[step - 1]}`}>
        <div className="flex gap-1.5" aria-hidden="true">
          {[1, 2, 3].map(n => (
            <div key={n} className={cn('h-1 flex-1 rounded-full transition-colors', n <= step ? 'bg-brand' : 'bg-line')} />
          ))}
        </div>
        <p className="text-[13px] text-muted mt-2">Step {step} of 3: {stepTitles[step - 1]}</p>
      </div>

      {/* ---- Step 1 ---- */}
      {step === 1 && (
        <div className="space-y-4">
          <TextField id="school-name" label={centre ? 'Centre name' : 'School name'} value={form.schoolName}
            onChange={e => update('schoolName', e.target.value)} placeholder={centre ? 'e.g. Bright Minds Tutorials' : 'e.g. Queens College'}
            error={fieldErrors.schoolName} />

          <div>
            <span className="block text-sm font-medium text-ink mb-1.5">Portal address</span>
            <div className={cn('flex items-center h-11 px-3 rounded border bg-surface text-sm', fieldErrors.subdomain ? 'border-danger' : 'border-line')}>
              {subdomainEdit ? (
                <input
                  aria-label="Portal address"
                  value={subdomainManual}
                  onChange={e => { setSubdomainManual(e.target.value); setField('subdomain', e.target.value); }}
                  onBlur={() => { if (!subdomainManual) { setSubdomainManual(''); setSubdomainEdit(false); } }}
                  className="flex-1 min-w-0 outline-none bg-transparent font-mono text-ink" autoFocus
                />
              ) : (
                <span className="flex-1 min-w-0 truncate font-mono text-ink">{form.subdomain || (centre ? 'your-centre' : 'your-school')}</span>
              )}
              <span className="text-muted text-[13px] shrink-0">.clarriva.com</span>
              <button type="button" onClick={() => { setSubdomainEdit(true); setSubdomainManual(form.subdomain); }}
                className="ml-2 p-1 text-muted hover:text-ink cursor-pointer" aria-label="Edit portal address">
                <Pencil size={14} aria-hidden="true" />
              </button>
            </div>
            {fieldErrors.subdomain && <p className="text-[13px] text-danger mt-1.5">{fieldErrors.subdomain}</p>}
          </div>

          {!fromCentres && <fieldset>
            <legend className="block text-sm font-medium text-ink mb-1.5">School type</legend>
            <div className="grid grid-cols-2 gap-2">
              {SCHOOL_TYPES.filter(t => t !== TUTORIAL_CENTRE).map(t => (
                <label key={t} className={cn(
                  'flex items-center min-h-11 px-3 py-2 rounded border text-sm cursor-pointer transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand',
                  form.schoolType === t ? 'border-brand bg-brand-soft text-brand font-medium' : 'border-line text-ink hover:bg-surface-2',
                )}>
                  <input type="radio" name="school-type" value={t} checked={form.schoolType === t}
                    onChange={() => setField('schoolType', t)} className="sr-only" />
                  {t}
                </label>
              ))}
            </div>
            {fieldErrors.schoolType && <p className="text-[13px] text-danger mt-1.5">{fieldErrors.schoolType}</p>}
          </fieldset>}

          {!centre && <>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="school-session" className="block text-sm font-medium text-ink mb-1.5">Session</label>
              <select id="school-session" value={form.session} onChange={e => setField('session', e.target.value)}
                className="w-full h-11 px-3 rounded border border-line text-sm outline-none bg-surface focus:border-brand">
                {sessionChoices().map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="school-term" className="block text-sm font-medium text-ink mb-1.5">Term now</label>
              <select id="school-term" value={form.term} onChange={e => setField('term', e.target.value)}
                className="w-full h-11 px-3 rounded border border-line text-sm outline-none bg-surface focus:border-brand">
                {['1st Term', '2nd Term', '3rd Term'].map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <p className="text-[13px] text-muted -mt-2">The session and term your school is in now. You can change them later in settings.</p>
          </>}

          <TextField id="school-students" label={centre ? 'How many students does your centre have?' : 'How many students does your school have?'} type="number"
            min={1} inputMode="numeric" value={form.students}
            onChange={e => setField('students', e.target.value)} placeholder="e.g. 240"
            hint={quoteHint} error={fieldErrors.students} />

          <div className="grid grid-cols-2 gap-3">
            <SearchSelect label="State" value={form.state} options={states} placeholder="Select state"
              error={fieldErrors.state}
              onSelect={name => { setField('state', name); setField('lga', ''); }} />
            <SearchSelect label="LGA" value={form.lga} options={lgas}
              placeholder={form.state ? 'Select LGA' : 'Choose a state first'}
              disabled={!form.state} error={fieldErrors.lga}
              onSelect={name => setField('lga', name)} />
          </div>

          <TextField id="school-address" label="Address (optional)" value={form.address}
            onChange={e => setField('address', e.target.value)} placeholder="e.g. 123 Broad Street" />

          <div className="flex justify-end pt-2">
            <Button onClick={handleContinue1} className="px-6">Continue</Button>
          </div>
        </div>
      )}

      {/* ---- Step 2 ---- */}
      {step === 2 && (
        <div className="space-y-4">
          <TextField id="admin-name" label="Full name" value={form.proprietorName}
            onChange={e => setField('proprietorName', e.target.value)} placeholder="e.g. Dr. Adebayo Ola"
            hint={centre ? 'This person will be the centre administrator.' : 'This person will be the school administrator.'} error={fieldErrors.proprietorName} />
          <TextField id="admin-phone" label="Phone number" type="tel" value={form.proprietorPhone}
            onChange={e => setField('proprietorPhone', e.target.value)} placeholder="08012345678"
            error={fieldErrors.proprietorPhone} />
          <div>
            <TextField id="admin-email" label="Email (optional)" type="email" value={form.proprietorEmail}
              onChange={e => setField('proprietorEmail', e.target.value)} placeholder="admin@school.com"
              hint="We email your confirmation code and a welcome message here, and use it to recover your password. Without a real email you get none of these." error={fieldErrors.proprietorEmail} />
            {fieldErrors.proprietorEmail && (
              <p className="text-[13px] mt-1">
                <Link href="/login" className="text-ink underline underline-offset-2">Sign in instead</Link>
              </p>
            )}
          </div>
          <div className="flex items-center justify-between pt-2">
            <Button variant="ghost" onClick={() => setStep(1)} className="px-0">Back</Button>
            <Button onClick={handleContinue2} className="px-6">Continue</Button>
          </div>
        </div>
      )}

      {/* ---- Step 3 ---- */}
      {step === 3 && (
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-y border-line py-4 text-sm">
            <div><dt className="text-[13px] text-muted">{centre ? 'Centre' : 'School'}</dt><dd className="text-ink mt-0.5">{form.schoolName}</dd></div>
            <div><dt className="text-[13px] text-muted">Type</dt><dd className="text-ink mt-0.5">{form.schoolType}</dd></div>
            <div><dt className="text-[13px] text-muted">Location</dt><dd className="text-ink mt-0.5">{form.lga}, {form.state}</dd></div>
            <div><dt className="text-[13px] text-muted">Administrator</dt><dd className="text-ink mt-0.5">{form.proprietorName}</dd></div>
            <div className="col-span-2"><dt className="text-[13px] text-muted">Portal</dt><dd className="text-ink mt-0.5 font-mono break-all">{portalUrl}</dd></div>
          </dl>

          <div>
            <PasswordField id="onboard-password" label="Password" autoComplete="new-password" value={password}
              onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters" error={fieldErrors.password} />
            {password && (
              <div className="mt-2" aria-live="polite">
                <div className="h-1 bg-line rounded-full overflow-hidden">
                  <div className={cn('h-full rounded-full transition-[width]', calcStrength(password).color)} style={{ width: `${calcStrength(password).pct}%` }} />
                </div>
                <p className="text-[13px] text-muted mt-1">Strength: {calcStrength(password).label}</p>
              </div>
            )}
          </div>

          <PasswordField id="onboard-confirm" label="Confirm password" autoComplete="new-password" value={confirmPw}
            onChange={e => setConfirmPw(e.target.value)} error={fieldErrors.confirmPw} />

          <div>
            <label className="flex items-start gap-2.5 cursor-pointer min-h-6">
              <input type="checkbox" checked={agreeTerms} onChange={e => { setAgreeTerms(e.target.checked); setFieldErrors(p => { const n = { ...p }; delete n.terms; return n; }); }}
                className="mt-0.5 w-4 h-4 accent-brand" />
              <span className="text-sm text-ink">I accept Clarriva&apos;s <Link href="/terms" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">terms of service</Link>.</span>
            </label>
            {fieldErrors.terms && <p className="text-[13px] text-danger mt-1.5">{fieldErrors.terms}</p>}
          </div>

          <FormError>{fieldErrors._general}</FormError>

          <div className="flex items-center justify-between pt-2">
            <Button variant="ghost" onClick={() => setStep(2)} className="px-0">Back</Button>
            <Button onClick={handleSubmit} disabled={loading} className="px-6">
              {loading ? 'Creating your portal…' : centre ? 'Create centre portal' : 'Create school portal'}
            </Button>
          </div>
        </div>
      )}

      <p className="text-[13px] text-muted mt-8 lg:hidden">
        Already have an account? <Link href="/login" className="text-ink underline underline-offset-2">Sign in</Link>
      </p>
    </AuthShell>
  );
}
