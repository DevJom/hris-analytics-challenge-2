'use client';

import { useEffect, useRef } from 'react';
import { Pagination } from '@/components/ui/pagination';
import { auditHref } from '@/lib/audit-logs';
import { useAuditNavigation } from './audit-controls';

export function AuditPagination({ page, pageCount }: {
  page: number; pageCount: number;
}) {
  const { filters, navigate, pending } = useAuditNavigation();
  const container = useRef<HTMLDivElement>(null);
  const focusLabel = useRef<string | null>(null);
  useEffect(() => {
    if (pending || !focusLabel.current) return;
    const label = focusLabel.current;
    focusLabel.current = null;
    if (document.activeElement !== document.body) return;
    const controls = Array.from(container.current?.querySelectorAll<HTMLElement>('a, button') ?? [])
      .filter(control => !control.matches(':disabled') && control.getClientRects().length > 0);
    const target = controls.find(control => control.getAttribute('aria-label') === label)
      ?? controls.find(control => control.getAttribute('aria-current') === 'page') ?? controls[0];
    target?.focus({ preventScroll: true });
  }, [page, pending]);
  return <div ref={container} className="ml-auto" aria-busy={pending}><Pagination label="Audit log pages" page={page} pageCount={pageCount}
    onPageChange={number => {
      if (pending) return;
      if (container.current?.contains(document.activeElement)) focusLabel.current = document.activeElement?.getAttribute('aria-label') ?? null;
      navigate({}, number, false);
    }}
    getPageHref={number => auditHref(filters, number)} /></div>;
}
