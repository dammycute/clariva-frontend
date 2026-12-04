// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const shell = vi.hoisted(() => ({ props: null as null | Record<string, unknown> }));
vi.mock('@/components/portal-shell', () => ({
  PortalShell: (props: Record<string, unknown>) => { shell.props = props; return null; },
}));

import PrincipalLayout from '@/app/principal/layout';
import StudentLayout from '@/app/student/layout';
import TeacherLayout from '@/app/teacher/layout';

describe('the notification bell', () => {
  afterEach(() => { cleanup(); shell.props = null; });

  it('is on for the student, who gets attendance, exam and invoice notices', () => {
    render(<StudentLayout>x</StudentLayout>);
    expect(shell.props?.bell).toBe(true);
  });

  it('is on for the principal, who reads the same school notices as the admin', () => {
    render(<PrincipalLayout>x</PrincipalLayout>);
    expect(shell.props?.bell).toBe(true);
  });

  it('stays off for the teacher, who has no notices yet', () => {
    render(<TeacherLayout>x</TeacherLayout>);
    expect(shell.props?.bell).toBeFalsy();
  });
});
