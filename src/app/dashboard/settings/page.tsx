'use client';

import { useIsCentre } from '@/lib/centre';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api, auth } from '@/lib/api';
import { LevelsSettings } from '@/components/levels-settings';
import { HubsSettings } from '@/components/hubs-settings';
import { shiftSession } from '@/lib/session-guess';

const TERMS = ['1st Term', '2nd Term', '3rd Term'];

const MESSAGE_SWITCHES = [
  { key: 'school_life', label: 'School news by email', help: 'Report cards ready, announcements, test dates and results released, repeated absence.' },
  { key: 'fees', label: 'Fee emails', help: 'New bills and reminders when fees are due.' },
  { key: 'sms', label: 'Short text messages', help: 'A short text for the same events, to guardians who have a phone number.' },
];

export default function SettingsPage() {
  const router = useRouter();
  const centre = useIsCentre();
  const [school, setSchool] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  async function loadSchool() {
    const me = await auth.me();
    if (!me || (me.role !== 'school_admin' && me.role !== 'super_admin')) {
      router.push('/login');
      return;
    }
    setLoading(true);
    if (me?.school_id) {
      const data = await api.schools.get(me.school_id);
      setSchool(data as Record<string, unknown>);
    }
    setLoading(false);
  }
  useEffect(() => { loadSchool(); }, []);

  function autoValues(offset: number) {
    const now = shiftSession(offset);
    return { session_offset: offset, current_term: now.term, current_academic_year: now.session };
  }

  function moveTerm(step: number) {
    setSchool(prev => prev ? { ...prev, ...autoValues((Number(prev.session_offset) || 0) + step) } : prev);
  }

  function update(field: string, value: unknown) {
    setSchool(prev => prev ? { ...prev, [field]: value } : prev);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!school?.id) return;
    setSaving(true);
    setMessage('');
    setIsError(false);
    try {
      await api.schools.update(school.id as string, school as Record<string, unknown>);
      setMessage('Settings saved.');
      setIsError(false);
    } catch (err: unknown) {
      setMessage(err instanceof Error ? err.message : 'Save failed');
      setIsError(true);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div role="status" className="text-sm text-muted p-8">Loading settings…</div>;

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-ink">{centre ? 'Centre Settings' : 'School Settings'}</h1>
        <p className="text-xs text-muted mt-0.5">{centre ? 'Manage your centre profile and sign-in rules' : 'Manage your school profile and current academic session'}</p>
      </div>

      {message && (
        <div role={isError ? 'alert' : 'status'} className={`px-4 py-2.5 rounded text-xs mb-4 ${!isError ? 'bg-success/10 text-success' : 'bg-danger-soft text-danger'}`}>
          {message}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-5">
        <div className="bg-surface border border-line rounded p-5">
          <h2 className="text-sm font-semibold text-ink mb-4">{centre ? 'Centre information' : 'School Information'}</h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label htmlFor="school-name" className="block text-xs font-semibold text-muted mb-1">{centre ? 'Centre name' : 'School Name'}</label>
              <input id="school-name" value={(school?.name as string) || ''} onChange={e => update('name', e.target.value)}
                className="w-full px-3 py-2.5 rounded border border-line text-sm outline-none focus:border-brand" />
            </div>
            <div>
              <label htmlFor="school-subdomain" className="block text-xs font-semibold text-muted mb-1">Subdomain</label>
              <input id="school-subdomain" value={(school?.subdomain as string) || ''} readOnly
                className="w-full px-3 py-2.5 rounded border border-line text-sm bg-page text-muted" />
            </div>
            {!centre && <div>
              <label htmlFor="school-type" className="block text-xs font-semibold text-muted mb-1">School Type</label>
              {/* The type decides the price (school or tutorial centre), so only Clarriva changes it. */}
              <input id="school-type" value={(school?.school_type as string) || ''} readOnly aria-describedby="school-type-hint"
                className="w-full px-3 py-2.5 rounded border border-line text-sm bg-page text-muted" />
              <p id="school-type-hint" className="text-xs text-muted mt-1">To change the school type, contact Clarriva support.</p>
            </div>}
            <div className="col-span-2">
              <label htmlFor="school-address" className="block text-xs font-semibold text-muted mb-1">Address</label>
              <textarea id="school-address" value={(school?.address as string) || ''} onChange={e => update('address', e.target.value)} rows={2}
                className="w-full px-3 py-2.5 rounded border border-line text-sm outline-none focus:border-brand" />
            </div>
            <div>
              <label htmlFor="school-state" className="block text-xs font-semibold text-muted mb-1">State</label>
              <input id="school-state" value={(school?.state as string) || ''} onChange={e => update('state', e.target.value)}
                className="w-full px-3 py-2.5 rounded border border-line text-sm outline-none focus:border-brand" />
            </div>
            <div>
              <label htmlFor="school-lga" className="block text-xs font-semibold text-muted mb-1">LGA</label>
              <input id="school-lga" value={(school?.lga as string) || ''} onChange={e => update('lga', e.target.value)}
                className="w-full px-3 py-2.5 rounded border border-line text-sm outline-none focus:border-brand" />
            </div>
          </div>
        </div>

        {!centre && (
        <div className="bg-surface border border-line rounded p-5">
          <h2 className="text-sm font-semibold text-ink mb-4">Current Session</h2>
          <label className="flex items-start gap-2.5 cursor-pointer mb-4">
            <input type="checkbox" checked={Boolean(school?.session_auto)}
              onChange={e => setSchool(prev => prev ? { ...prev, session_auto: e.target.checked, ...(e.target.checked ? autoValues(Number(prev.session_offset) || 0) : {}) } : prev)}
              className="w-4 h-4 mt-0.5 rounded border-line text-brand focus:ring-brand" />
            <span className="text-sm text-ink">
              Automatic
              <span className="block text-xs text-muted mt-0.5">The term and session follow the date, so nobody has to change them each term or year.</span>
            </span>
          </label>
          {school?.session_auto ? (
            <div>
              <p className="text-base font-semibold text-ink" aria-live="polite">{school.current_term as string}, {school.current_academic_year as string}</p>
              <div className="flex items-center gap-2 mt-2">
                <button type="button" aria-label="One term earlier" onClick={() => moveTerm(-1)}
                  className="h-9 w-9 rounded border border-line text-lg leading-none hover:bg-page">−</button>
                <button type="button" aria-label="One term later" onClick={() => moveTerm(1)}
                  className="h-9 w-9 rounded border border-line text-lg leading-none hover:bg-page">+</button>
                <span className="text-xs text-muted">
                  {Number(school.session_offset) === 0 ? 'Following the date.'
                    : `${Math.abs(Number(school.session_offset))} term${Math.abs(Number(school.session_offset)) === 1 ? '' : 's'} ${Number(school.session_offset) < 0 ? 'behind' : 'ahead of'} the usual dates. Kept for next year too.`}
                </span>
              </div>
              <p className="text-xs text-muted mt-2">Use − if your school starts its term later than the usual dates, and + if earlier. Press Save to keep it.</p>
            </div>
          ) : (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="current-term" className="block text-xs font-semibold text-muted mb-1">Current Term</label>
              <select id="current-term" value={(school?.current_term as string) || '1st Term'} onChange={e => update('current_term', e.target.value)}
                className="w-full px-3 py-2.5 rounded border border-line text-sm outline-none bg-surface focus:border-brand">
                {TERMS.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="academic-year" className="block text-xs font-semibold text-muted mb-1">Academic Year</label>
              <input id="academic-year" value={(school?.current_academic_year as string) || ''} onChange={e => update('current_academic_year', e.target.value)}
                placeholder="2026/2027" aria-describedby="academic-year-hint"
                className="w-full px-3 py-2.5 rounded border border-line text-sm outline-none focus:border-brand" />
              <p id="academic-year-hint" className="text-xs text-muted mt-1">Write it like 2026/2027. Every page starts on this term and year.</p>
            </div>
          </div>
          )}
        </div>

        )}
        {!centre && (
        <div className="bg-surface border border-line rounded p-5">
          <h2 className="text-sm font-semibold text-ink mb-1">Levels and sections</h2>
          <p className="text-xs text-muted mb-4">Tick the sections your school teaches. Every list of year groups uses these.</p>
          <LevelsSettings />
        </div>

        )}
        <div className="bg-surface border border-line rounded p-5">
          <h2 className="text-sm font-semibold text-ink mb-4">Student sign-in</h2>
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input type="checkbox" checked={school?.single_device_students !== false}
              onChange={e => update('single_device_students', e.target.checked)}
              className="w-4 h-4 mt-0.5 rounded border-line text-brand focus:ring-brand" />
            <span className="text-sm text-ink">
              One device at a time
              <span className="block text-xs text-muted mt-0.5">
                A student who signs in on a new device is signed out of the old one. During a running exam, a different device cannot sign in until the exam is submitted or a {centre ? 'tutor' : 'teacher'} signs the student out.
              </span>
            </span>
          </label>
        </div>

        {!centre && (
        <div className="bg-surface border border-line rounded p-5">
          <h2 className="text-sm font-semibold text-ink mb-1">Messages to families</h2>
          <p className="text-xs text-muted mb-4">Off until you turn them on. Only parents and guardians with a real email address are written to. Marks and report details are never put in a message.</p>
          <div className="space-y-3">
            {MESSAGE_SWITCHES.map(sw => (
              <label key={sw.key} className="flex items-start gap-2.5 cursor-pointer">
                <input type="checkbox" checked={!!(school?.message_settings as Record<string, boolean> | undefined)?.[sw.key]}
                  onChange={e => update('message_settings', { ...((school?.message_settings as Record<string, boolean>) || {}), [sw.key]: e.target.checked })}
                  className="w-4 h-4 mt-0.5 rounded border-line text-brand focus:ring-brand" />
                <span className="text-sm text-ink">
                  {sw.label}
                  <span className="block text-xs text-muted mt-0.5">{sw.help}</span>
                </span>
              </label>
            ))}
          </div>
        </div>

        )}
        <div className="bg-surface border border-line rounded p-5">
          <h2 className="text-sm font-semibold text-ink mb-4">{centre ? 'Owner / Contact' : 'Proprietor / Contact'}</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="proprietor-name" className="block text-xs font-semibold text-muted mb-1">{centre ? 'Owner name' : 'Proprietor Name'}</label>
              <input id="proprietor-name" value={(school?.proprietor_name as string) || ''} onChange={e => update('proprietor_name', e.target.value)}
                className="w-full px-3 py-2.5 rounded border border-line text-sm outline-none focus:border-brand" />
            </div>
            <div>
              <label htmlFor="proprietor-phone" className="block text-xs font-semibold text-muted mb-1">{centre ? 'Owner phone' : 'Proprietor Phone'}</label>
              <input id="proprietor-phone" value={(school?.proprietor_phone as string) || ''} onChange={e => update('proprietor_phone', e.target.value)}
                className="w-full px-3 py-2.5 rounded border border-line text-sm outline-none focus:border-brand" />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <button type="submit" disabled={saving}
            className="text-sm px-6 py-2.5 rounded bg-brand text-brand-ink hover:opacity-90 disabled:opacity-50 cursor-pointer min-h-[44px]">
            {saving ? 'Saving…' : 'Save Settings'}
          </button>
        </div>
      </form>

      <div className="mt-5">
        <HubsSettings defaultYear={(school?.current_academic_year as string) || ''} />
      </div>
    </div>
  );
}
