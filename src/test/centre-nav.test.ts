import { describe, expect, it } from 'vitest';
import { centreNav, schoolNav } from '@/lib/centre';

const nav = [
  { section: '', items: [{ label: 'Dashboard', href: '/principal', icon: null }] },
  { section: 'School', items: [
    { label: 'Classes', href: '/dashboard/students?tab=classes', icon: null },
    { label: 'Timetable', href: '/principal/timetable', icon: null },
  ]},
  { section: 'Academics', items: [
    { label: 'Grades', href: '/principal/grades', icon: null },
    { label: 'Report cards', href: '/principal/reports', icon: null },
  ]},
  { section: 'Administration', items: [{ label: 'Teachers', href: '/principal/teachers', icon: null }] },
];

describe('centre menu', () => {
  const menu = centreNav(nav);
  const labels = menu.flatMap(s => s.items.map(i => i.label));

  it('hides the term-based screens and drops sections left empty', () => {
    expect(labels).not.toContain('Timetable');
    expect(labels).not.toContain('Grades');
    expect(labels).not.toContain('Report cards');
    expect(menu.map(s => s.section)).not.toContain('Academics');
  });

  it('uses the centre words', () => {
    expect(labels).toEqual(['Dashboard', 'Batches', 'Tutors']);
    expect(menu.map(s => s.section)).toContain('Centre');
  });
});

describe('centre-only items', () => {
  const withPractice = [{ section: '', items: [
    { label: 'CBT', href: '/student/exams', icon: null },
    { label: 'Past questions', href: '/student/practice', icon: null, centreOnly: true },
  ]}];

  it('shows them to a centre and hides them from a school', () => {
    expect(centreNav(withPractice)[0].items.map(i => i.label)).toContain('Past questions');
    expect(schoolNav(withPractice)[0].items.map(i => i.label)).toEqual(['CBT']);
  });
});
