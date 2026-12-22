import Link from 'next/link';

const ITEMS = [
  { key: 'home', label: 'Home', href: '/invigilator/' },
  { key: 'exams', label: 'Exams', href: '/invigilator/#exams' },
  { key: 'room', label: 'Room', href: '/invigilator/sign/' },
  { key: 'health', label: 'Health', href: '/invigilator/health/' },
  { key: 'sync', label: 'Sync results', href: '/invigilator/#sync' },
  { key: 'pair', label: 'Pair', href: '/invigilator/pair/' },
] as const;

export type HubPage = (typeof ITEMS)[number]['key'];

/** The hub laptop's top menu. `onChoose` lets the invigilator screen close an open room first. */
export function HubMenu({ current, onChoose }: { current: HubPage; onChoose?: () => void }) {
  return (
    <nav aria-label="Hub" className="print:hidden bg-surface border-b border-line px-5 flex flex-wrap items-center gap-x-1 text-sm">
      {ITEMS.map(item => (
        <Link key={item.key} href={item.href} onClick={onChoose} aria-current={item.key === current ? 'page' : undefined}
          className={`px-3 py-2.5 border-b-2 ${item.key === current ? 'border-brand text-ink font-medium' : 'border-transparent text-muted hover:text-ink'}`}>
          {item.label}
        </Link>
      ))}
      <Link href="/login/" className="ml-auto py-2.5 text-muted underline underline-offset-2">Student sign-in</Link>
    </nav>
  );
}
