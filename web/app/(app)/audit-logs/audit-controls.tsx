'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function AuditRefresh() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return <Button type="button" variant="outline" disabled={pending} onClick={() => start(() => router.refresh())}
    className="cursor-pointer" aria-busy={pending}>
    <RefreshCw aria-hidden="true" className={pending ? 'size-4 animate-spin' : 'size-4'} /> Refresh
  </Button>;
}
