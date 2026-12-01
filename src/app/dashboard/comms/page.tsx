'use client';
import { Megaphone } from 'lucide-react';

/**
 * Announcements are hidden for now (owner decision D12): publishing one reached nobody, yet
 * showed "Published". The menu link is gone; this page only explains if someone has the address.
 * They return in plan session S16, once the people they are meant for can read them.
 */
export default function CommsPage() {
  return (
    <div className="p-12 flex flex-col items-center text-center">
      <Megaphone size={24} aria-hidden="true" className="mb-3 text-muted" />
      <h1 className="text-base font-semibold text-ink mb-1">Announcements are coming soon</h1>
      <p className="text-sm text-muted max-w-sm">
        We are finishing this so that teachers, students and parents can see what you send. Nothing is lost.
      </p>
    </div>
  );
}
