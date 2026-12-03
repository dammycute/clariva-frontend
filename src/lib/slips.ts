import { request } from '@/lib/api';

/** One person's sign-in details, shown once when they are made. Passwords are never stored. */
export interface Slip {
  name: string; class?: string; admission_no?: string; email?: string; password: string;
  parent_password?: string; shares_parent_with?: string; role?: string;
}

/** The rows of the download. `kind` is who the details are for. */
export function slipsCsv(kind: 'students' | 'staff', schoolCode: string, rows: Slip[]) {
  if (kind === 'staff') {
    return { headers: ['Name', 'Email', 'Job', 'Password'], rows: rows.map(m => [m.name, m.email ?? '', m.role ?? '', m.password]) };
  }
  return {
    headers: ['Name', 'Class', 'School code', 'Admission number', 'Student password', 'Parent password', 'Parent shares login with'],
    rows: rows.map(m => [m.name, m.class ?? '', schoolCode, m.admission_no ?? '', m.password, m.parent_password ?? '', m.shares_parent_with ?? '']),
  };
}

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

/** Opens the print window with one cut-out slip each. False when the browser blocked the window. */
export function printSlips(kind: 'students' | 'staff', schoolCode: string, rows: Slip[]): boolean {
  const cards = rows.map(m => kind === 'staff'
    ? `<div class="c"><b>${esc(m.name)}</b><br>Email: ${esc(m.email ?? '')}<br>Password: <b>${esc(m.password)}</b><br><small>You will choose a new password when you first sign in.</small></div>`
    : `<div class="c"><b>${esc(m.name)}</b> ${m.class ? `(${esc(m.class)})` : ''}<br>School code: <b>${esc(schoolCode)}</b><br>Admission number: <b>${esc(m.admission_no ?? '')}</b><br>Student password: <b>${esc(m.password)}</b><br>${m.parent_password ? `Parent password: <b>${esc(m.parent_password)}</b>` : m.shares_parent_with ? `Parent: sign in with the same parent password as ${esc(m.shares_parent_with)}` : ''}</div>`).join('');
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.write(`<!doctype html><title>Sign-in details</title><style>body{font:14px sans-serif}.c{border:1px dashed #888;padding:10px;margin:0;width:48%;box-sizing:border-box;display:inline-block;vertical-align:top;break-inside:avoid;height:52mm}@page{margin:10mm}</style>${cards}`);
  w.document.close();
  w.focus();
  w.print();
  return true;
}

/** Tick "hand out sign-in details" on the setup checklist. A failure is not worth stopping for. */
export async function markHandedOut(schoolId: string | number | null | undefined) {
  if (!schoolId) return;
  try { await request('POST', `/schools/${schoolId}/setup_mark/`, { step: 'handout' }); } catch { /* the slips are already in hand */ }
}
