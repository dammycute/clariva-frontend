/** Plan S6 and S7: the setup checklist from real data, the class builder, the sign-in details screen. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const request = vi.fn();
const downloadCsv = vi.fn();
const downloadSlipsPdf = vi.fn();
const printSlips = vi.fn();
const studentsList = vi.fn();

vi.mock('@/lib/api', () => ({
  request: (...a: unknown[]) => request(...a),
  api: {
    classes: { list: () => Promise.resolve([{ id: 'c1', name: 'JSS1A' }, { id: 'c2', name: 'JSS1B' }]) },
    students: { list: (...a: unknown[]) => studentsList(...a) },
    schools: { get: () => Promise.resolve({ subdomain: 'queens' }) },
    levels: { list: () => Promise.resolve(['JSS1', 'JSS2', 'Primary 1'].map((name, i) => (
      { id: name, name, order: i, is_active: true, in_use: false, section: 'junior_secondary', next_level: null, next_level_name: null }))) },
  },
  auth: { me: () => Promise.resolve({ school_id: 'sch1' }) },
}));
vi.mock('@/lib/csv', () => ({ downloadCsv: (...a: unknown[]) => downloadCsv(...a) }));
vi.mock('@/lib/slips-pdf', () => ({ downloadSlipsPdf: (...a: unknown[]) => downloadSlipsPdf(...a) }));
vi.mock('@/lib/slips', async () => {
  const real = await vi.importActual<typeof import('@/lib/slips')>('@/lib/slips');
  return { ...real, printSlips: (...a: unknown[]) => printSlips(...a) };
});
vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));

import { SetupNext } from '@/components/setup-next';
import { ClassBuilder } from '@/components/class-builder';
import HandoutTab from '@/app/dashboard/students/handout-tab';
import { SETUP_GUIDE } from '@/lib/setup-guide';

beforeEach(() => { request.mockReset(); downloadCsv.mockReset(); downloadSlipsPdf.mockReset(); printSlips.mockReset(); studentsList.mockReset(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const statusWith = (doneIds: number[]) => Object.fromEntries(SETUP_GUIDE.map(s => [s.id, { done: doneIds.includes(s.id), detail: `detail ${s.id}` }]));

describe('what do I do next', () => {
  it('shows the first step still to do, in the order that works, with one button', () => {
    render(<SetupNext status={statusWith([2, 4])} failed={false} unpaid={false} onRetry={() => {}} onShowAll={() => {}} />);
    expect(screen.getByText(/2 of 10 done/)).toBeInTheDocument();
    expect(screen.getByRole('heading')).toHaveTextContent('Next: Confirm the school year and term');
    expect(screen.getByText('Go there').closest('a')).toHaveAttribute('href', '/dashboard/settings');
  });

  it('moves on to classes once the year and levels are done', () => {
    render(<SetupNext status={statusWith([1, 2])} failed={false} unpaid={false} onRetry={() => {}} onShowAll={() => {}} />);
    expect(screen.getByRole('heading')).toHaveTextContent('Next: Create your classes');
    expect(screen.getByText('Now: detail 3')).toBeInTheDocument();
  });

  it('opens the whole list on request', () => {
    const all = vi.fn();
    render(<SetupNext status={statusWith([])} failed={false} unpaid={false} onRetry={() => {}} onShowAll={all} />);
    fireEvent.click(screen.getByText('See all steps'));
    expect(all).toHaveBeenCalled();
  });

  it('says so, with Try again, when the progress cannot be loaded, and shows nothing when it is all done', () => {
    const retry = vi.fn();
    const { unmount } = render(<SetupNext status={null} failed onRetry={retry} onShowAll={() => {}} unpaid={false} />);
    fireEvent.click(screen.getByText('Try again'));
    expect(retry).toHaveBeenCalled();
    unmount();
    const done = render(<SetupNext status={statusWith(SETUP_GUIDE.map(s => s.id))} failed={false} unpaid={false} onRetry={() => {}} onShowAll={() => {}} />);
    expect(done.container).toBeEmptyDOMElement();
  });

  it('before payment, points at paying, not at a locked screen', () => {
    render(<SetupNext status={statusWith([1])} failed={false} unpaid onRetry={() => {}} onShowAll={() => {}} />);
    expect(screen.getByRole('heading')).toHaveTextContent(/Pay to open the rest/);
    expect(screen.queryByText('Go there')).toBeNull();
  });
});

describe('the class builder', () => {
  const existing = [{ name: 'JSS1A', year_group: 'JSS1' }];
  const preview = { will_create: [{ name: 'JSS1B', level: 'JSS1' }, { name: 'JSS1C', level: 'JSS1' }], already_exist: ['JSS1A'], count: 2, created: false };

  it('lists the levels with what each already has, and makes nothing until the end', async () => {
    request.mockResolvedValue(preview);
    render(<ClassBuilder existing={existing} onClose={() => {}} onDone={() => {}} />);
    expect(await screen.findByText('Already has JSS1A')).toBeInTheDocument();
    expect(screen.getAllByText('No classes yet').length).toBe(2);
    expect(screen.getByText('Create the classes')).toBeDisabled();
  });

  it('shows the preview first and only then lets the classes be made', async () => {
    request.mockResolvedValue(preview);
    const done = vi.fn(); const close = vi.fn();
    render(<ClassBuilder existing={existing} onClose={close} onDone={done} />);
    fireEvent.change(await screen.findByLabelText('JSS1'), { target: { value: 'A-C' } });
    fireEvent.click(screen.getByText('Show what will be made'));
    expect(await screen.findByText(/This will create 2 classes/)).toBeInTheDocument();
    expect(screen.getByText('JSS1B, JSS1C')).toBeInTheDocument();
    expect(screen.getByText(/Already there, and kept: JSS1A/)).toBeInTheDocument();
    expect(request).toHaveBeenCalledWith('POST', '/classes/build/', { levels: [{ level: 'JSS1', arms: 'A-C' }], preview: true });
    request.mockResolvedValue({ ...preview, created: true });
    fireEvent.click(screen.getByText('Create 2 classes'));
    await waitFor(() => expect(done).toHaveBeenCalled());
    expect(request).toHaveBeenLastCalledWith('POST', '/classes/build/', { levels: [{ level: 'JSS1', arms: 'A-C' }] });
    expect(close).toHaveBeenCalled();
  });

  it('asks to look again after the arms are changed', async () => {
    request.mockResolvedValue(preview);
    render(<ClassBuilder existing={existing} onClose={() => {}} onDone={() => {}} />);
    const box = await screen.findByLabelText('JSS1');
    fireEvent.change(box, { target: { value: 'A-C' } });
    fireEvent.click(screen.getByText('Show what will be made'));
    await screen.findByText(/This will create 2 classes/);
    fireEvent.change(box, { target: { value: 'A-D' } });
    expect(screen.queryByText(/This will create 2 classes/)).toBeNull();
    expect(screen.getByText('Create the classes')).toBeDisabled();
  });

  it('lets a level have one class with no arm, such as Creche or Primary 1', async () => {
    request.mockResolvedValue({ will_create: [{ name: 'Primary 1', level: 'Primary 1' }], already_exist: [], count: 1, created: false });
    render(<ClassBuilder existing={[]} onClose={() => {}} onDone={() => {}} />);
    await screen.findByLabelText('Primary 1');
    const row = screen.getByLabelText('Primary 1').parentElement as HTMLElement;
    fireEvent.click(within(row).getByLabelText('No arms'));
    expect((screen.getByLabelText('Primary 1') as HTMLInputElement).disabled).toBe(true);
    fireEvent.click(screen.getByText('Show what will be made'));
    await screen.findByText(/This will create 1 class/);
    expect(request).toHaveBeenCalledWith('POST', '/classes/build/', { levels: [{ level: 'Primary 1', arms: '', single: true }], preview: true });
  });

  it('can switch every level to no arms at once', async () => {
    render(<ClassBuilder existing={[]} onClose={() => {}} onDone={() => {}} />);
    fireEvent.click(await screen.findByText('No arms for every level'));
    const boxes = screen.getAllByLabelText('No arms') as HTMLInputElement[];
    expect(boxes.length).toBeGreaterThan(1);
    expect(boxes.every(b => b.checked)).toBe(true);
    expect(screen.getByText('Show what will be made')).not.toBeDisabled();
  });

  it('fills the same arms into every level', async () => {
    render(<ClassBuilder existing={[]} onClose={() => {}} onDone={() => {}} />);
    fireEvent.change(await screen.findByLabelText('Same arms for every level'), { target: { value: '3' } });
    fireEvent.click(screen.getByText('Fill them all'));
    expect((screen.getByLabelText('JSS2') as HTMLInputElement).value).toBe('3');
    expect((screen.getByLabelText('Primary 1') as HTMLInputElement).value).toBe('3');
  });

  it('shows the server\'s plain reason when a level is refused, and keeps what was typed', async () => {
    request.mockRejectedValue(new Error('SS3 is switched off. Switch it on in Settings first.'));
    render(<ClassBuilder existing={[]} onClose={() => {}} onDone={() => {}} />);
    const box = await screen.findByLabelText('JSS1');
    fireEvent.change(box, { target: { value: 'A' } });
    fireEvent.click(screen.getByText('Show what will be made'));
    expect(await screen.findByRole('alert')).toHaveTextContent('switched off');
    expect((box as HTMLInputElement).value).toBe('A');
  });
});

describe('sign-in details screen', () => {
  const pupils = [
    { id: 'p1', first_name: 'Ada', last_name: 'Obi', admission_no: 'A1', has_account: true },
    { id: 'p2', first_name: 'Bayo', last_name: 'Eze', admission_no: 'A2', has_account: false },
    { id: 'p3', first_name: 'Chi', last_name: 'Ola', admission_no: null, has_account: false },
  ];

  async function openClass() {
    studentsList.mockResolvedValue(pupils);
    render(<HandoutTab />);
    fireEvent.change(await screen.findByLabelText('Class'), { target: { value: 'c1' } });
    await screen.findByText('Ada Obi');
  }

  it('says how many students have a login and who cannot have one yet', async () => {
    await openClass();
    expect(screen.getByRole('status')).toHaveTextContent('1 of 3');
    expect(screen.getByRole('status')).toHaveTextContent('1 have no admission number');
    expect(screen.getByText('Make logins for 1 student who has none')).toBeEnabled();
  });

  it('makes the missing logins and offers them for download, with the school code', async () => {
    request.mockImplementation((_m: string, path: string) => {
      if (path.endsWith('bulk_create_accounts/')) return Promise.resolve({ created: [{ name: 'Bayo Eze', admission_no: 'A2', email: '', password: 'pw2', parent_password: 'pp2' }] });
      return Promise.resolve({});
    });
    await openClass();
    fireEvent.click(screen.getByText('Make logins for 1 student who has none'));
    expect(await screen.findByText(/Ready to hand out \(1\)/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Download PDF'));
    await waitFor(() => expect(downloadSlipsPdf).toHaveBeenCalled());
    const [kind, code, slips, name] = downloadSlipsPdf.mock.calls[0] as ['students' | 'staff', string, { name: string; admission_no: string; password: string; parent_password: string }[], string];
    expect(kind).toBe('students');
    expect(code).toBe('queens');
    expect(name).toContain('JSS1A');
    expect(name).toMatch(/\.pdf$/);
    expect(slips[0]).toMatchObject({ name: 'Bayo Eze', admission_no: 'A2', password: 'pw2', parent_password: 'pp2' });
    await waitFor(() => expect(request).toHaveBeenCalledWith('POST', '/schools/sch1/setup_mark/', { step: 'handout' }));
  });

  it('asks before making new passwords for a whole class, and does nothing on no', async () => {
    await openClass();
    const ask = vi.spyOn(window, 'confirm').mockReturnValueOnce(false);
    fireEvent.click(screen.getByText('New passwords for the whole class'));
    expect(ask).toHaveBeenCalled();
    expect(request).not.toHaveBeenCalledWith('POST', '/students/regenerate_logins/', expect.anything());
  });

  it('makes new passwords for the class once the person says yes', async () => {
    request.mockResolvedValue({ school_code: 'queens', logins: [{ name: 'Ada Obi', admission_no: 'A1', email: '', password: 'NEW1', parent_password: 'NEWP1' }] });
    await openClass();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(screen.getByText('New passwords for the whole class'));
    expect(await screen.findByText(/Ready to hand out \(1\)/)).toBeInTheDocument();
    expect(request).toHaveBeenCalledWith('POST', '/students/regenerate_logins/', { class_id: 'c1', include_parents: true });
    expect(screen.getByText('NEW1')).toBeInTheDocument();
  });

  it('renews one student\'s password and one parent\'s password separately', async () => {
    request.mockImplementation((_m: string, path: string) => {
      if (path.endsWith('reset_password/')) return Promise.resolve({ admission_no: 'A1', email: '', password: 'S-NEW' });
      if (path.endsWith('reset_parent_password/')) return Promise.resolve({ admission_no: 'A1', parent_password: 'P-NEW' });
      return Promise.resolve({});
    });
    await openClass();
    fireEvent.click(screen.getByText('New password'));
    await screen.findByText('S-NEW');
    fireEvent.click(screen.getByText('New parent password'));
    await screen.findByText('P-NEW');
    expect(screen.getByText('S-NEW')).toBeInTheDocument();          // the first is kept beside the second
    expect(screen.getByText(/Ready to hand out \(1\)/)).toBeInTheDocument();
  });

  it('prints the slips and ticks the checklist, or says when the browser blocked the window', async () => {
    request.mockResolvedValue({ created: [{ name: 'Bayo Eze', admission_no: 'A2', email: '', password: 'pw2', parent_password: 'pp2' }] });
    await openClass();
    fireEvent.click(screen.getByText('Make logins for 1 student who has none'));
    await screen.findByText(/Ready to hand out/);
    printSlips.mockReturnValueOnce(false);
    fireEvent.click(screen.getByText('Print slips'));
    expect(await screen.findByRole('alert')).toHaveTextContent('blocked the print window');
    printSlips.mockReturnValueOnce(true);
    fireEvent.click(screen.getByText('Print slips'));
    await waitFor(() => expect(request).toHaveBeenCalledWith('POST', '/schools/sch1/setup_mark/', { step: 'handout' }));
  });
});
