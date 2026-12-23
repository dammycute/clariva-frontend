// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>,
}));

import { HubMenu } from '@/components/hub/hub-menu';

describe('Hub top menu', () => {
  afterEach(cleanup);

  it('links to every hub screen, so staff never type an address', () => {
    render(<HubMenu current="home" />);
    const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href');
    expect(href('Home')).toBe('/invigilator/');
    expect(screen.queryByRole('link', { name: 'Exams' })).toBeNull();   // Home already lists the exams
    expect(href('Room')).toBe('/invigilator/sign/');
    expect(href('Health')).toBe('/invigilator/health/');
    expect(href('Sync results')).toBe('/invigilator/#sync');
    expect(href('Pair')).toBe('/invigilator/pair/');
    expect(href('Student sign-in')).toBe('/login/');
  });

  it('marks the screen you are on', () => {
    render(<HubMenu current="health" />);
    expect(screen.getByRole('link', { name: 'Health' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Home' }).getAttribute('aria-current')).toBeNull();
  });

  it('tells the page when a menu item is chosen, so the room view can close', () => {
    const onChoose = vi.fn();
    render(<HubMenu current="home" onChoose={onChoose} />);
    fireEvent.click(screen.getByRole('link', { name: 'Home' }));
    expect(onChoose).toHaveBeenCalled();
  });
});
