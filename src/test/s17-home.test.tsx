/** Plan S17: what each role sees first. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.fn();
const news = vi.fn();
vi.mock('@/lib/api', () => ({
  api: { home: { get: (...a: unknown[]) => get(...a) } },
  portal: { news: (...a: unknown[]) => news(...a) },
}));
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));

import { ApprovalQueue, BursarFigures, MyDay, StudentDue, useHome } from '@/components/home-panels';

function Harness({ which, base = '/principal' }: { which: 'queue' | 'day' | 'bursar' | 'student'; base?: string }) {
  const home = useHome();
  return which === 'queue' ? <ApprovalQueue base={base} home={home} />
    : which === 'day' ? <MyDay home={home} />
    : which === 'bursar' ? <BursarFigures home={home} />
    : <StudentDue home={home} />;
}

const base = { role: 'principal', term: '1st Term', academic_year: '2026/2027' };
beforeEach(() => { get.mockReset(); news.mockReset(); news.mockResolvedValue({ unread: 0, items: [] }); });
afterEach(() => cleanup());

describe('principal: waiting for my approval', () => {
  it('lists each class and subject with how many students, linking to the marks screen', async () => {
    get.mockResolvedValue({ ...base, waiting: [{ class_id: 'c1', class_name: 'JSS1A', subject_id: 's1', subject_name: 'Maths', students: 24, sent: null }], cards_to_release: 3 });
    render(<Harness which="queue" />);
    expect(await screen.findByText('JSS1A')).toBeInTheDocument();
    expect(screen.getByText(/24 students, review/)).toBeInTheDocument();
    expect(screen.getByText(/Maths/).closest('a')).toHaveAttribute('href', '/principal/grades');
    expect(screen.getByText('3 report cards are ready to release').closest('a')).toHaveAttribute('href', '/principal/reports');
  });

  it('says so when nothing is waiting', async () => {
    get.mockResolvedValue({ ...base, waiting: [], cards_to_release: 0 });
    render(<Harness which="queue" />);
    expect(await screen.findByText('Nothing is waiting for you.')).toBeInTheDocument();
    expect(screen.queryByText(/ready to release/)).toBeNull();
  });

  it('says it could not load, with Try again, instead of showing "nothing is waiting"', async () => {
    get.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce({ ...base, waiting: [], cards_to_release: 0 });
    render(<Harness which="queue" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('could not load');
    expect(screen.queryByText('Nothing is waiting for you.')).toBeNull();
    fireEvent.click(screen.getByText('Try again'));
    expect(await screen.findByText('Nothing is waiting for you.')).toBeInTheDocument();
  });
});

describe('teacher: my classes today', () => {
  it('shows attendance and unsent marks for each class, and what was sent back with the note', async () => {
    get.mockResolvedValue({ ...base, role: 'teacher',
      classes: [{ id: 'c1', name: 'JSS1A', attendance_taken: false, marks_not_sent: 12 }, { id: 'c2', name: 'JSS1B', attendance_taken: true, marks_not_sent: 0 }],
      sent_back: [{ subject: 'Maths', class_name: 'JSS1A', note: 'Exam mark looks wrong' }] });
    render(<Harness which="day" />);
    expect(await screen.findByText('Take attendance')).toHaveAttribute('href', '/teacher/attendance');
    expect(screen.getByText('12 marks not sent')).toBeInTheDocument();
    expect(screen.getByText('Attendance taken')).toBeInTheDocument();
    expect(screen.getByText('No marks waiting')).toBeInTheDocument();
    expect(screen.getByText('Exam mark looks wrong')).toBeInTheDocument();
  });

  it('tells a teacher with no classes what to do', async () => {
    get.mockResolvedValue({ ...base, role: 'teacher', classes: [], sent_back: [] });
    render(<Harness which="day" />);
    expect(await screen.findByText(/Ask your school admin to say who teaches what/)).toBeInTheDocument();
  });
});

describe('bursar and student', () => {
  it('shows who owes, how much is still to collect and what came in today', async () => {
    get.mockResolvedValue({ ...base, role: 'bursary', fees: { students_owing: 14, outstanding: 350000, received_today: 45000 } });
    render(<Harness which="bursar" />);
    expect(await screen.findByText('14')).toBeInTheDocument();
    expect(screen.getByText('₦350,000')).toBeInTheDocument();
    expect(screen.getByText('₦45,000')).toBeInTheDocument();
  });

  it('lists tests to do, whether each is open, and unread announcements', async () => {
    get.mockResolvedValue({ ...base, role: 'student', exams_due: [
      { id: 'e1', title: 'Maths Test 1', subject: 'Maths', open: true, ends: null }, { id: 'e2', title: 'English Test', subject: null, open: false, ends: null }] });
    news.mockResolvedValue({ unread: 2, items: [] });
    render(<Harness which="student" />);
    expect(await screen.findByText('Maths Test 1')).toBeInTheDocument();
    expect(screen.getByText('Open now')).toBeInTheDocument();
    expect(screen.getByText('Not open yet')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText(/2 new announcements/)).toBeInTheDocument());
  });

  it('says there is nothing to do when there is nothing', async () => {
    get.mockResolvedValue({ ...base, role: 'student', exams_due: [] });
    render(<Harness which="student" />);
    expect(await screen.findByText('You have nothing to do right now.')).toBeInTheDocument();
  });
});
