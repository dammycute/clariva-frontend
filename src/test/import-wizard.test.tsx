/** The import tool on screen: instructions, matching columns, deciding what is unclear, saving in groups. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const request = vi.fn();
const downloadCsv = vi.fn();
const downloadSlipsPdf = vi.fn();

vi.mock('@/lib/api', () => ({
  request: (...a: unknown[]) => request(...a),
  api: {
    classes: { list: () => Promise.resolve([{ id: 'c1', name: 'JSS1A' }, { id: 'c2', name: 'JSS1B' }]) },
    schools: { get: () => Promise.resolve({ subdomain: 'queens' }) },
  },
  auth: { me: () => Promise.resolve({ school_id: 'sch1' }) },
}));
vi.mock('@/lib/csv', () => ({ downloadCsv: (...a: unknown[]) => downloadCsv(...a) }));
vi.mock('@/lib/slips-pdf', () => ({ downloadSlipsPdf: (...a: unknown[]) => downloadSlipsPdf(...a) }));

import { ImportWizard } from '@/components/import-wizard';

const FIELDS = [
  { key: 'full_name', label: 'Full name (one column)', help: 'First and last name together.', also_called: ['Name'] },
  { key: 'last_name', label: 'Surname', help: 'The family name.', also_called: ['Last Name'] },
  { key: 'gender', label: 'Gender', help: 'M, F, Male, Female, Boy or Girl.', also_called: ['Sex'] },
  { key: 'class', label: 'Class (with arm)', help: 'Such as JSS1A.', also_called: ['Class'] },
];

const analysis = {
  id: 'imp1', kind: 'students', filename: 'list.csv', sheets: [{ index: 0, name: 'File', rows: 3 }], sheet: 0,
  header_row: 0, first_rows: [['Name', 'Sex', 'Class']],
  headings: [
    { index: 0, heading: 'Name', field: 'full_name', sure: true, why: 'The heading matches', samples: ['Ada Obi'] },
    { index: 1, heading: 'Sex', field: 'gender', sure: true, why: 'The heading matches', samples: ['F'] },
    { index: 2, heading: 'Wards group', field: 'class', sure: false, why: 'The values look like this', samples: ['JSS2A'] },
  ],
  mapping: { '0': 'full_name', '1': 'gender', '2': 'class' }, row_count: 2, too_many: false, fields: FIELDS, problems: [],
};

const readyPlan = {
  summary: { total: 2, to_add: 2, skipped: 0, problems: 0, classes_to_create: [] },
  questions: [], class_decisions_needed: [], siblings: [], blockers: [], can_run: true,
  attention_rows: [], sample_rows: [], hidden_attention: 0,
};

const blockedPlan = {
  ...readyPlan, can_run: false, blockers: ['Decide what to do about the classes that were not found.'],
  class_decisions_needed: [{ raw: 'JSS2A', key: 'JSS2A', name: 'JSS2A', count: 2, state: 'missing', reason: '', options: [] }],
};

function route(overrides: Record<string, unknown> = {}) {
  request.mockImplementation((method: string, path: string, body?: unknown) => {
    const key = `${method} ${path.replace(/\/imports\/imp1/, '/imports/ID')}`;
    if (key in overrides) {
      const v = overrides[key];
      return typeof v === 'function' ? (v as (b: unknown) => unknown)(body) : Promise.resolve(v);
    }
    if (key.startsWith('GET /imports/fields/')) return Promise.resolve({ fields: FIELDS, max_rows: 2000, max_mb: 5 });
    if (key === 'GET /imports/') return Promise.resolve([]);
    if (key === 'POST /imports/') return Promise.resolve(analysis);
    if (key === 'POST /imports/ID/plan/') return Promise.resolve(readyPlan);
    return Promise.reject(new Error(`unexpected ${key}`));
  });
}

beforeEach(() => { request.mockReset(); downloadCsv.mockReset(); downloadSlipsPdf.mockReset(); route(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

async function startWith(text = 'Surname\tSex\tClass\nObi\tF\tJSS2A\n') {
  render(<ImportWizard kind="students" onClose={vi.fn()} />);
  fireEvent.change(await screen.findByLabelText(/Or paste the rows/), { target: { value: text } });
  fireEvent.click(screen.getByText('Read my file'));
  await screen.findByText(/We found/);
}

describe('instructions', () => {
  it('are on screen before anything is uploaded, with every column and its other names', async () => {
    render(<ImportWizard kind="students" onClose={vi.fn()} />);
    expect(await screen.findByText('How to prepare your file')).toBeInTheDocument();
    expect(screen.getByText(/One student on each row/i)).toBeInTheDocument();
    expect(screen.getByText(/Your headings do not have to match ours/)).toBeInTheDocument();
    expect(screen.getByText(/Also written as: Sex\./)).toBeInTheDocument();
    expect(screen.getByText(/JSS1A, JSS 1 A, Js1-A/)).toBeInTheDocument();
    expect(screen.getByText(/never join students by name alone/i)).toBeInTheDocument();
  });

  it('offer an example file to download', async () => {
    render(<ImportWizard kind="students" onClose={vi.fn()} />);
    fireEvent.click(await screen.findByText('Download an example file'));
    expect(downloadCsv.mock.calls[0][0]).toBe('students-example.csv');
  });

  it('say the same for staff, with their own advice', async () => {
    render(<ImportWizard kind="staff" onClose={vi.fn()} />);
    expect(await screen.findByText(/Every staff member needs an email address/)).toBeInTheDocument();
  });
});

describe('reading and matching', () => {
  it('asks for a file or pasted rows first', async () => {
    render(<ImportWizard kind="students" onClose={vi.fn()} />);
    fireEvent.click(await screen.findByText('Read my file'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a file, paste a Google Sheets link, or paste the rows.');
  });

  it('reads a Google Sheets link the same way as a file', async () => {
    route();
    render(<ImportWizard kind="students" onClose={vi.fn()} />);
    fireEvent.change(await screen.findByLabelText('Or paste a Google Sheets link'), { target: { value: 'https://docs.google.com/spreadsheets/d/abc123/edit' } });
    fireEvent.click(screen.getByText('Read my file'));
    await screen.findByLabelText('What is the column "Name"?');
    const post = request.mock.calls.find(c => c[0] === 'POST' && c[1] === '/imports/');
    const body = post?.[2] as FormData;
    expect(body.get('sheet_url')).toBe('https://docs.google.com/spreadsheets/d/abc123/edit');
    expect(body.get('file')).toBeNull();
  });

  it('shows our guess for each column with the examples, and the person can change it', async () => {
    await startWith();
    const sex = screen.getByLabelText('What is the column "Sex"?') as HTMLSelectElement;
    expect(sex.value).toBe('gender');
    expect(screen.getByText('Ada Obi')).toBeInTheDocument();
    expect(screen.getByText(/Our guess: the values look like this. Please check./)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('What is the column "Wards group"?'), { target: { value: '' } });
    expect((screen.getByLabelText('What is the column "Wards group"?') as HTMLSelectElement).value).toBe('');
  });

  it('shows the help for the chosen field beside it', async () => {
    await startWith();
    expect(screen.getAllByText('M, F, Male, Female, Boy or Girl.').length).toBeGreaterThan(0);
  });

  it('cannot go on until a name column is chosen', async () => {
    await startWith();
    fireEvent.change(screen.getByLabelText('What is the column "Name"?'), { target: { value: '' } });
    expect(screen.getByText('Check my file')).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(/Say which column holds the name/);
  });

  it('sends the chosen columns when the file is checked', async () => {
    await startWith();
    fireEvent.change(screen.getByLabelText('What is the column "Sex"?'), { target: { value: '' } });
    fireEvent.click(screen.getByText('Check my file'));
    await screen.findByText(/will be added/);
    const call = request.mock.calls.find(c => String(c[1]).endsWith('/plan/'));
    expect((call![2] as { mapping: Record<string, string | null> }).mapping).toEqual({ '0': 'full_name', '1': null, '2': 'class' });
  });

  it('tells the person plainly when the file cannot be read', async () => {
    route({ 'POST /imports/': () => Promise.reject(new Error('This is an old Excel file (.xls). Open it in Excel and use Save As.')) });
    render(<ImportWizard kind="students" onClose={vi.fn()} />);
    fireEvent.change(await screen.findByLabelText(/Or paste the rows/), { target: { value: 'x' } });
    fireEvent.click(screen.getByText('Read my file'));
    expect(await screen.findByRole('alert')).toHaveTextContent('old Excel file');
  });
});

describe('deciding', () => {
  it('blocks saving until a missing class is decided, then counts the classes to create', async () => {
    route({ 'POST /imports/ID/plan/': blockedPlan });
    await startWith();
    fireEvent.click(screen.getByText('Check my file'));
    expect(await screen.findByText(/Classes we could not find/)).toBeInTheDocument();
    expect(screen.getByText(/Add 2 students/)).toBeDisabled();
    route({
      'POST /imports/ID/plan/': (body: unknown) => Promise.resolve(
        (body as { class_decisions?: Record<string, string> }).class_decisions?.JSS2A === 'create'
          ? { ...readyPlan, summary: { ...readyPlan.summary, classes_to_create: [{ name: 'JSS2A', count: 2 }] } } : blockedPlan),
    });
    fireEvent.change(screen.getByLabelText('What to do with the class JSS2A'), { target: { value: 'create' } });
    await waitFor(() => expect(screen.getByText(/Add 2 students and create 1 class/)).toBeEnabled());
  });

  it('asks about an unclear date instead of guessing', async () => {
    route({ 'POST /imports/ID/plan/': { ...readyPlan, can_run: false, blockers: ['Answer the question about dates first.'],
      questions: [{ key: 'date_order', text: 'Some dates, like "03/04/2015", could be day first or month first. Which is right?',
        choices: [{ value: 'dmy', label: 'Day first' }, { value: 'mdy', label: 'Month first' }] }] } });
    await startWith();
    fireEvent.click(screen.getByText('Check my file'));
    expect(await screen.findByText(/could be day first or month first/)).toBeInTheDocument();
    expect(screen.getByLabelText('Day first')).not.toBeChecked();
  });

  it('offers brothers and sisters as a yes or no, never joined on its own', async () => {
    route({ 'POST /imports/ID/plan/': { ...readyPlan, siblings: [{ key: 'phone:08031234567', label: 'Parent phone 08031234567',
      guardian_name: 'Mrs Obi', confirmed: false, rows: [{ row: 2, name: 'Ada Obi', class: 'JSS1A' }, { row: 3, name: 'Chi Obi', class: 'JSS1B' }], existing: [] }] } });
    await startWith();
    fireEvent.click(screen.getByText('Check my file'));
    const box = await screen.findByRole('checkbox', { name: /Parent phone 08031234567/ });
    expect(box).not.toBeChecked();
    route({ 'POST /imports/ID/plan/': { ...readyPlan, siblings: [] } });
    fireEvent.click(box);
    await waitFor(() => expect(request.mock.calls.some(c => (c[2] as { sibling_confirmed?: string[] })?.sibling_confirmed?.includes('phone:08031234567'))).toBe(true));
  });

  it('lists the rows that need a look with a plain reason', async () => {
    route({ 'POST /imports/ID/plan/': { ...readyPlan, can_run: false, blockers: ['Fix the rows with problems, or choose to leave them out.'],
      summary: { ...readyPlan.summary, problems: 1, to_add: 1 },
      attention_rows: [{ row: 3, status: 'problem', reason: 'There is no name on this row.', warnings: [], name: '' }] } });
    await startWith();
    fireEvent.click(screen.getByText('Check my file'));
    expect(await screen.findByText(/There is no name on this row/)).toBeInTheDocument();
    expect(screen.getByLabelText('Name for row 3')).toBeInTheDocument();
    expect(screen.getByLabelText('Leave out the rows with problems')).toBeInTheDocument();
  });
});

describe('fixing a problem row', () => {
  it('gives a box for the wrong field only, so an email is typed in the email box', async () => {
    route({ 'POST /imports/ID/plan/': { ...readyPlan, can_run: false, blockers: ['Fix the rows with problems, or choose to leave them out.'],
      summary: { ...readyPlan.summary, problems: 1, to_add: 1 },
      attention_rows: [{ row: 8, status: 'problem', reason: 'The email is empty. Staff sign in with their email.', warnings: [], name: 'Samuel Danjuma', fix: ['email'] }] } });
    await startWith();
    fireEvent.click(screen.getByText('Check my file'));
    expect(await screen.findByLabelText('Email for row 8')).toBeInTheDocument();
    expect(screen.queryByLabelText('Name for row 8')).toBeNull();
  });
});

describe('saving', () => {
  const made = (n: number) => Array.from({ length: n }, (_, i) => ({
    row: i + 2, name: `Pupil ${i}`, class: 'JSS1A', admission_no: `QC/${i}`, email: '', password: `pw${i}`, parent_password: `pp${i}`,
  }));

  async function toReview() {
    await startWith();
    fireEvent.click(screen.getByText('Check my file'));
    await screen.findByText(/will be added/);
  }

  it('saves in groups, shows progress, then offers the sign-in details with the school code', async () => {
    const answers = [
      { done: 20, total: 40, finished: false, created: made(2), failed: [] },
      { done: 40, total: 40, finished: true, created: made(1), failed: [] },
    ];
    route({ 'POST /imports/ID/run/': () => Promise.resolve(answers.shift()) });
    await toReview();
    fireEvent.click(screen.getByText(/Add 2 students/));
    expect(await screen.findByText(/students added/)).toBeInTheDocument();
    expect(request.mock.calls.filter(c => String(c[1]).endsWith('/run/')).length).toBe(2);
    fireEvent.click(screen.getByText('Download PDF'));
    await waitFor(() => expect(downloadSlipsPdf).toHaveBeenCalled());
    const [kind, code, slips, name] = downloadSlipsPdf.mock.calls[0] as ['students' | 'staff', string, unknown[], string];
    expect(kind).toBe('students');
    expect(code).toBe('queens');
    expect(name).toBe('students-sign-in-slips.pdf');
    expect(slips).toHaveLength(3);
  });

  it('keeps going from where it stopped after a failure, adding nobody twice', async () => {
    let calls = 0;
    route({ 'POST /imports/ID/run/': () => {
      calls += 1;
      if (calls === 1) return Promise.resolve({ done: 20, total: 40, finished: false, created: made(2), failed: [] });
      if (calls === 2) return Promise.reject(new Error('Network error'));
      return Promise.resolve({ done: 40, total: 40, finished: true, created: made(1), failed: [] });
    } });
    await toReview();
    fireEvent.click(screen.getByText(/Add 2 students/));
    expect(await screen.findByText(/press Continue to carry on where it stopped/)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('20 of 40');
    fireEvent.click(screen.getByText('Continue'));
    expect(await screen.findByText(/students added/)).toBeInTheDocument();
    // the people shown before the failure are not lost
    fireEvent.click(screen.getByText('Download PDF'));
    await waitFor(() => expect(downloadSlipsPdf).toHaveBeenCalled());
    expect((downloadSlipsPdf.mock.calls[0][2] as unknown[]).length).toBe(3);
  });

  it('warns before closing when the sign-in details were not saved', async () => {
    route({ 'POST /imports/ID/run/': { done: 2, total: 2, finished: true, created: made(2), failed: [] } });
    const onClose = vi.fn();
    render(<ImportWizard kind="students" onClose={onClose} />);
    fireEvent.change(await screen.findByLabelText(/Or paste the rows/), { target: { value: 'x\ny' } });
    fireEvent.click(screen.getByText('Read my file'));
    await screen.findByText(/We found/);
    fireEvent.click(screen.getByText('Check my file'));
    await screen.findByText(/will be added/);
    fireEvent.click(screen.getByText(/Add 2 students/));
    await screen.findByText(/students added/);
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
    fireEvent.click(screen.getByText('Close'));
    expect(ask).toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Download PDF'));
    await waitFor(() => expect(downloadSlipsPdf).toHaveBeenCalled());
    fireEvent.click(screen.getByText('Close'));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('shows rows that could not be saved', async () => {
    route({ 'POST /imports/ID/run/': { done: 2, total: 2, finished: true, created: made(1), failed: [{ row: 3, error: 'boom' }] } });
    await toReview();
    fireEvent.click(screen.getByText(/Add 2 students/));
    expect(await screen.findByText(/Row 3: boom/)).toBeInTheDocument();
  });

  it('makes new passwords on request when slips were lost', async () => {
    route({
      'POST /imports/ID/run/': { done: 2, total: 2, finished: true, created: made(2), failed: [] },
      'POST /imports/ID/regenerate/': { school_code: 'queens', logins: [{ name: 'Pupil 0', admission_no: 'QC/0', password: 'NEWPASS', parent_password: 'NEWPARENT' }] },
    });
    await toReview();
    fireEvent.click(screen.getByText(/Add 2 students/));
    fireEvent.click(await screen.findByText('I lost the slips: make new passwords'));
    await waitFor(() => expect(request).toHaveBeenCalledWith('POST', '/imports/imp1/regenerate/', { include_parents: true }));
    fireEvent.click(await screen.findByText('Download PDF'));
    await waitFor(() => expect(downloadSlipsPdf).toHaveBeenCalled());
    expect((downloadSlipsPdf.mock.calls[0][2] as { password: string }[])[0].password).toBe('NEWPASS');
  });

  it('asks before undoing an import', async () => {
    route({ 'POST /imports/ID/run/': { done: 2, total: 2, finished: true, created: made(2), failed: [] },
      'POST /imports/ID/undo/': { removed: 2, kept: [], classes_removed: 0 } });
    await toReview();
    fireEvent.click(screen.getByText(/Add 2 students/));
    const undo = await screen.findByText('Undo this import');
    vi.spyOn(window, 'confirm').mockReturnValueOnce(false);
    fireEvent.click(undo);
    expect(request.mock.calls.some(c => String(c[1]).endsWith('/undo/'))).toBe(false);
    vi.spyOn(window, 'confirm').mockReturnValueOnce(true);
    fireEvent.click(undo);
    expect(await screen.findByText(/Import undone/)).toBeInTheDocument();
  });
});

describe('unfinished imports', () => {
  it('can be continued, and a connection that stopped does not lose them', async () => {
    route({
      'GET /imports/': [{ id: 'imp1', kind: 'students', status: 'planned', filename: 'form1.xlsx', total: 30, created: 0, created_at: '' }],
      'GET /imports/ID/': { id: 'imp1', status: 'planned', total: 30, created: 0, analysis, config: { mapping: analysis.mapping }, plan: readyPlan },
    });
    render(<ImportWizard kind="students" onClose={vi.fn()} />);
    const list = await screen.findByText('Unfinished imports');
    expect(within(list.closest('section')!).getByText(/form1.xlsx/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Continue'));
    expect(await screen.findByText(/will be added/)).toBeInTheDocument();
  });
});
