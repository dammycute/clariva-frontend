'use client';

import dynamic from 'next/dynamic';

// The video parts only run in the browser.
const ClassRoom = dynamic(() => import('@/components/live/class-room').then(m => m.ClassRoom), { ssr: false });

export default function LiveClassPage() {
  return <ClassRoom backHref="/dashboard/live" />;
}
