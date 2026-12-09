'use client';

import { Button } from '@/components/ui/button';

export function RetryButton() {
  return <Button onClick={() => window.location.reload()} className="mt-6">Try again</Button>;
}
